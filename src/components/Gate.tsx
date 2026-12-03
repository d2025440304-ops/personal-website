import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { createPrefixHasher, toHex } from './sha256'
import {
  buildHistory,
  meetsTarget,
  minerHeader,
  pickBits,
  raceSync,
  targetPrefix,
  visitorInput,
  type Block,
  type GuestReceipt,
} from './chain'
import { blockDelay, buildWorld, type Point, type World } from './network'
import type { MineWorkerMessage, MineWorkerRequest } from './mine.worker'
import './Gate.css'

/**
 * 开场：区块网络
 *   1. 左上角打出 ssh 命令
 *   2. 几十个 P2P 节点从四面八方飞入、交错连线；我的四个仓库作为区块随机散落其间，
 *      按 prev 关系连成一条折线（日期是各仓库的首次提交日期）。版面每次进站都不同
 *   3. 镜头停在全景：散在各处的几个矿工同时挖访客块 #4，每个矿工把自己的 id 写进区块头，
 *      各自的 nonce 和哈希都在跳，底部是实时的竞争读数（Web Worker 离线计算）
 *   4. 谁先挖到谁胜出（真随机）：胜者封存、接上链、向邻居广播，其余候选块作废
 *   5. 镜头推到胜者身上锁定；之后可以翻看：点区块、← → 键、拖拽平移、滚轮/双指缩放、底部的区块索引；
 *      按 Enter 进入主页
 *
 * 性能设计：
 *   - 挖矿全程在 Web Worker 里跑零分配 midstate SHA-256，不阻塞主线程与 GC；
 *   - 网络节点与连线用屏幕空间 <canvas> 绘制，与 .world 的 transform 在同一个 rAF 帧里同步更新，
 *     避免超大缩放 SVG 重光栅化以及拖拽/缩放时的 React 重渲染。
 */

const COMMAND = 'ssh guest@dbexy.me'

// 期望出块时间（秒）：所有矿工合计的期望尝试次数是 2^bits，所以比赛时长和矿工数无关
const MINE_SECONDS = 2.6
// 超过这么久还没挖到，每隔一段时间把难度下调 2 位
const RETARGET_AFTER_MS = 4400
const RETARGET_EVERY_MS = 700
// 快进时用的难度：约 4000 次尝试，几毫秒内完成
const FAST_BITS = 12
// 挖矿总时长上限：超时直接降到快进难度补齐，避免弱机长时间占用 CPU
const MINE_TOTAL_CAP_MS = 12_000

// step：0..COMMAND.length 是命令打到第几个字，之后每 +1 进入下一段
const TYPED_END = COMMAND.length
const STEP_NET = TYPED_END + 1 // 网络成形，历史区块落位
const STEP_MINE = STEP_NET + 1 // 全景下多个矿工同时挖（由 Worker 推进到下一步）
const STEP_WON = STEP_MINE + 1 // 有人挖到：胜者封存、接上链、广播，其余候选块作废
const STEP_READY = STEP_WON + 1 // 镜头推到胜者锁定；可以翻看、可以进入

// 离场总时长，和 Gate.css 里幕布的过渡（延迟 + 时长）保持一致
const LIFT_MS = 1100

// 镜头缩放的范围（滚轮 / 双指）
const MIN_SCALE = 0.2
const MAX_SCALE = 2.2

/** 返回从当前 step 推进到下一步要等多久（毫秒）；挖矿阶段不走这里 */
function delayAfter(step: number): number {
  if (step === 0) return 400 // 开场先停半拍
  if (step < TYPED_END) return 30 + Math.random() * 30 // 打字节奏略有起伏，像人在敲
  if (step === TYPED_END) return 320 // 敲完命令后的"回车"
  if (step === STEP_NET) return 2500 // 等节点飞完、区块落完
  return 1300 // 胜者揭晓后在全景里停一拍，看清是谁、接上链，再推进去
}

/** 某一段该不该露出来：没到时用 visibility 隐藏（仍占位，也不会被 Tab 聚焦到） */
const reveal = (shown: boolean) => (shown ? 'gate__in' : 'gate__wait')

/** 长标题在下划线后插零宽空格，窄处只在下划线换行 */
const breakable = (title: string) => title.replace('_', '_\u200b')

/** 系统是否开启了"减弱动效" */
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 精确求解三次贝塞尔缓动，用于 rAF 镜头与 Canvas 节点动画 */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const sampleX = (t: number) => ((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t
  const sampleY = (t: number) => ((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t
  const derivX = (t: number) => 3 * (1 - 3 * x2 + 3 * x1) * t * t + 2 * (3 * x2 - 6 * x1) * t + 3 * x1
  return (x: number): number => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 5; i++) {
      const err = sampleX(t) - x
      const d = derivX(t)
      if (Math.abs(err) < 1e-5 || Math.abs(d) < 1e-5) break
      t -= err / d
    }
    return sampleY(Math.min(1, Math.max(0, t)))
  }
}

const easeCam = cubicBezier(0.65, 0, 0.25, 1)
// 胜者锁定专用的强减速曲线（expo-out）：快速逼近、末端长而轻地定格，像镜头滑行刹停
const easeLock = cubicBezier(0.16, 1, 0.3, 1)
const easePeer = cubicBezier(0.22, 1, 0.36, 1)
const easeOut = cubicBezier(0, 0, 0.58, 1)

/** 把哈希的前导 0 单独包起来高亮；short 为 true 时中间省略 */
function Hash({ value, short = false }: { value: string; short?: boolean }) {
  const zeros = value.match(/^0*/)?.[0].length ?? 0
  const rest = value.slice(zeros)
  // 缩写时前导 0 最多保留 8 个（创世块的 prev 是 64 个 0）
  const head = short ? '0'.repeat(Math.min(zeros, 8)) : value.slice(0, zeros)
  const tail = short ? (rest ? `${rest.slice(0, 8)}…${rest.slice(-4)}` : '…') : rest
  return (
    <>
      <span className="hash__zeros">{head}</span>
      {tail}
    </>
  )
}

type MineState = {
  /** 每个矿工当前的 nonce；胜者的就是中奖的 nonce */
  nonces: number[]
  /** 每个矿工最近一次算出的哈希 */
  hashes: string[]
  bits: number
  rate: number
  /** 胜出的矿工序号；还没人挖到为 null */
  winner: number | null
  /** 挖到时的用时（毫秒）；没挖到为 null */
  foundMs: number | null
}

/** 镜头：看向世界坐标 (x, y)，缩放 s */
type CamPose = { x: number; y: number; s: number }
type CamAnim = {
  cur: CamPose
  from: CamPose
  to: CamPose
  start: number
  ms: number
  ease: (t: number) => number
  /** 当前段播完后紧接着播的下一段，用于"先平移对准、再推近锁定"的两段式运镜 */
  next?: { to: CamPose; ms: number; ease: (t: number) => number }
}
type Viewport = { w: number; h: number }

const readViewport = (): Viewport => ({ w: window.innerWidth, h: window.innerHeight })
const isCompact = (v: Viewport) => v.w <= 720

/** 镜头在屏幕上的锚点：移动端偏上避开底部面板，桌面端居中略偏上 */
const anchorOf = (v: Viewport) => ({
  x: v.w / 2,
  y: isCompact(v) ? v.h * 0.36 : v.h * 0.42,
})

/** 总览镜头：把所有卡片装进顶部元信息和底部面板之间的视窗里 */
const overview = (v: Viewport, half: { w: number; h: number }, zoom = 1): CamPose => {
  if (isCompact(v)) {
    const availW = Math.max(240, v.w - 32)
    const availH = Math.max(220, v.h - 320)
    return {
      x: 0,
      y: 0,
      s: Math.min(availW / (half.w * 2 + 40), availH / (half.h * 2 + 40)) * zoom,
    }
  }
  return {
    x: 0,
    y: 0,
    s: Math.min(v.w / (half.w * 2 + 160), (v.h * 0.54) / (half.h * 2 + 60)) * zoom,
  }
}

/** 特写镜头：对准世界里的某一点 */
const closeUp = (v: Viewport, p: Point): CamPose => ({
  ...p,
  s: isCompact(v)
    ? Math.min(0.94, (v.w - 40) / 300, Math.max(180, v.h - 330) / 215)
    : Math.min(1.05, v.w / 440),
})

type StageClock = {
  netOn: boolean
  mining: boolean
  winner: number | null
  still: boolean
  netStart: number
  mineStart: number
  wonStart: number
}

/** 在同一帧里把网络节点与连线画到屏幕空间 <canvas> 上 */
function drawNetworkCanvas(
  ctx: CanvasRenderingContext2D,
  world: World,
  cam: CamPose,
  v: Viewport,
  clock: StageClock,
  now: number,
) {
  ctx.clearRect(0, 0, v.w, v.h)
  if (!clock.netOn) return

  const a = anchorOf(v)
  const sx = (wx: number) => a.x + (wx - cam.x) * cam.s
  const sy = (wy: number) => a.y + (wy - cam.y) * cam.s
  const found = clock.winner !== null
  const still = clock.still

  // 1. 普通 P2P 连线与矿工连线
  for (let i = 0; i < world.edges.length; i++) {
    const e = world.edges[i]
    if (e.miner !== null && !clock.mining) continue

    const lost = found && e.miner !== null && e.miner !== clock.winner
    const broadcast = found && e.miner !== null && e.miner === clock.winner

    let alpha = 0.16
    if (lost) {
      if (still) continue
      const lt = Math.min(1, Math.max(0, (now - clock.wonStart) / 600))
      if (lt >= 1) continue
      alpha *= 1 - easeOut(lt)
    }

    const baseStart = e.miner === null ? clock.netStart : clock.mineStart
    const drawP = still ? 1 : Math.min(1, Math.max(0, (now - baseStart - e.delay * 1000) / 700))
    if (drawP <= 0) continue

    const ax = sx(e.a.x)
    const ay = sy(e.a.y)
    const bx = sx(e.b.x)
    const by = sy(e.b.y)
    const k = drawP < 1 ? easeOut(drawP) : 1

    ctx.lineWidth = 1
    ctx.strokeStyle = `rgba(233, 236, 241, ${alpha.toFixed(3)})`
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k)
    ctx.stroke()

    // 消息转发光点（跑 2 趟，每趟 900ms）
    if (e.gossip && !found && !still) {
      const gt = (now - baseStart - (e.delay + 0.5) * 1000) / 900
      if (gt >= 0 && gt < 2) {
        const p = gt % 1
        const p0 = Math.max(0, p - 0.1)
        ctx.lineWidth = 2
        ctx.lineCap = 'round'
        ctx.strokeStyle = 'rgb(169, 189, 255)'
        ctx.beginPath()
        ctx.moveTo(ax + (bx - ax) * p0, ay + (by - ay) * p0)
        ctx.lineTo(ax + (bx - ax) * p, ay + (by - ay) * p)
        ctx.stroke()
      }
    }

    // 胜者广播光点（双层描边替代高开销 shadowBlur，从胜者向外跑两趟）
    if (broadcast && !still) {
      const bt = (now - clock.wonStart - 200) / 700
      if (bt >= 0 && bt < 2) {
        const p = bt % 1
        const p0 = Math.max(0, p - 0.16)
        const x0 = ax + (bx - ax) * p0
        const y0 = ay + (by - ay) * p0
        const x1 = ax + (bx - ax) * p
        const y1 = ay + (by - ay) * p

        ctx.lineCap = 'round'
        ctx.lineWidth = 7
        ctx.strokeStyle = 'rgba(169, 189, 255, 0.35)'
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
        ctx.stroke()

        ctx.lineWidth = 3
        ctx.strokeStyle = '#ffffff'
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
        ctx.stroke()
      }
    }
  }

  // 2. 历史区块之间的 prev 链
  ctx.lineWidth = 2
  ctx.lineCap = 'butt'
  ctx.strokeStyle = 'rgba(169, 189, 255, 0.7)'
  for (let i = 0; i < world.blocks.length - 1; i++) {
    const p0 = world.blocks[i]
    const p1 = world.blocks[i + 1]
    const drawP = still ? 1 : Math.min(1, Math.max(0, (now - clock.netStart - (blockDelay(i + 1) + 0.35) * 1000) / 800))
    if (drawP <= 0) continue
    const k = drawP < 1 ? easeOut(drawP) : 1
    const ax = sx(p0.x)
    const ay = sy(p0.y)
    const bx = sx(p1.x)
    const by = sy(p1.y)
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k)
    ctx.stroke()
  }

  // 3. 胜者接上链尾的 prev 连线
  if (clock.winner !== null) {
    const tail = world.blocks[world.blocks.length - 1]
    const winPos = world.miners[clock.winner]
    const drawP = still ? 1 : Math.min(1, Math.max(0, (now - clock.wonStart - 150) / 800))
    if (drawP > 0) {
      const k = drawP < 1 ? easeOut(drawP) : 1
      const ax = sx(tail.x)
      const ay = sy(tail.y)
      const bx = sx(winPos.x)
      const by = sy(winPos.y)
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k)
      ctx.stroke()
    }
  }

  // 4. P2P 节点：先画光晕再画实心点，减少状态切换
  for (let i = 0; i < world.peers.length; i++) {
    const p = world.peers[i]
    const t = still ? 1 : Math.min(1, Math.max(0, (now - clock.netStart - p.delay * 1000) / 1100))
    if (t <= 0) continue
    const e = t < 1 ? easePeer(t) : 1
    const wx = p.x + p.dx * (1 - e)
    const wy = p.y + p.dy * (1 - e)
    const px = sx(wx)
    const py = sy(wy)
    const r = p.r * cam.s

    ctx.fillStyle = `rgba(169, 189, 255, ${(0.09 * t).toFixed(3)})`
    ctx.beginPath()
    ctx.arc(px, py, r * 4, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = `rgba(233, 236, 241, ${(0.78 * t).toFixed(3)})`
    ctx.beginPath()
    ctx.arc(px, py, Math.max(1.2, r), 0, Math.PI * 2)
    ctx.fill()
  }
}

type Props = {
  /** 幕布开始收起时调用：父组件在这里放开首屏动画、记下已入场与本次挖出的区块凭证 */
  onLift: (receipt: GuestReceipt | null) => void
  /** 幕布完全收起后调用：父组件在这里卸载本组件 */
  onDone: () => void
  /** 回到四选一入口门扉 */
  onBackToPortal?: () => void
  /** 索引层盖在上方时挂起：视觉保留，但不再接收键盘与指针 */
  suspended?: boolean
}

function Gate({ onLift, onDone, onBackToPortal, suspended = false }: Props) {
  // 只算一次的数据：历史区块、访客块输入、这次进站的网络版面、每个矿工的候选区块头
  const [history] = useState(buildHistory)
  const [visitor] = useState(visitorInput)
  const [world, setWorld] = useState(() => buildWorld(window.innerWidth < window.innerHeight))
  const last = history.length // 访客块的序号
  const tipHash = history[last - 1].hash
  const [heads, setHeads] = useState(() => world.miners.map((m) => minerHeader(visitor, tipHash, m.id)))

  /** 以低难度一口气比完，返回最终状态（快进和减弱动效共用） */
  const mineFast = useCallback((): MineState => {
    const t0 = performance.now()
    const r = raceSync(heads, FAST_BITS)
    return { ...r, bits: FAST_BITS, rate: 0, foundMs: performance.now() - t0 }
  }, [heads])

  const [reduced, setReduced] = useState(prefersReducedMotion)
  const [step, setStep] = useState(reduced ? STEP_READY : 0)
  const [mine, setMine] = useState<MineState | null>(() => (reduced ? mineFast() : null))
  // 是否被快进过：快进时跳过封存闪光，所有延迟动画立刻到位
  const [jumped, setJumped] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [lifting, setLifting] = useState(false)
  // 幕布裂开的位置（px），离场时按当前查看的区块位置量出来
  const [seam, setSeam] = useState<number | null>(null)
  // 正在查看的区块；默认是访客块。ref 版本给运镜 effect 读，避免它随翻看重跑
  const [focusIdx, setFocusIdx] = useState(last)
  const focusRef = useRef(last)

  const gateRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const blockRefs = useRef<(HTMLButtonElement | null)[]>([])
  const enterRef = useRef<HTMLButtonElement>(null)
  const liftingRef = useRef(false)
  // 离场定时器：组件先被卸载（例如点「切换入口」）时必须清掉，
  // 否则它还会飘一次 onDone 到父组件，把用户刚打开的门扉直接关掉
  const liftTimerRef = useRef<number | null>(null)

  // 视口与镜头状态全放在 ref 里，由单个 rAF 循环驱动，避免拖拽/缩放触发 React 重渲染
  const [viewportRef] = useState(() => ({ current: readViewport() }))
  const [camRef] = useState(() => ({
    current: ((): CamAnim => {
      const v = readViewport()
      const init =
        reduced && mine?.winner != null
          ? closeUp(v, world.miners[mine.winner])
          : overview(v, world.half, 1.6)
      return { cur: { ...init }, from: { ...init }, to: { ...init }, start: 0, ms: 0, ease: easeCam }
    })(),
  }))
  const canvasCtxRef = useRef<CanvasRenderingContext2D | null>(null)
  const stageRef = useRef<StageClock>({
    netOn: reduced,
    mining: reduced,
    winner: mine?.winner ?? null,
    still: reduced,
    netStart: 0,
    mineStart: 0,
    wonStart: 0,
  })
  const rafRef = useRef(0)

  // 拖拽与双指缩放：记录当前所有按下的指针；单指平移，双指捏合缩放
  const pointersRef = useRef<Map<number, Point>>(new Map())
  const dragRef = useRef<{ px: number; py: number; cx: number; cy: number; moved: boolean } | null>(null)
  const pinchRef = useRef<{ dist: number; cx: number; cy: number; s: number; wx: number; wy: number } | null>(null)
  const suppressClickRef = useRef(false)

  const stepRef = useRef(step)
  const posOfRef = useRef<(i: number) => Point>(() => ({ x: 0, y: 0 }))

  const ready = step >= STEP_READY
  const winner = mine?.winner ?? null
  const found = winner !== null
  const total = last + 1 // 链上区块总数（含访客块）

  /** 第 i 个区块在世界里的位置；访客块就在胜出矿工那里 */
  const posOf = useCallback(
    (i: number): Point => (i < last ? world.blocks[i] : world.miners[winner ?? 0]),
    [world, last, winner],
  )

  // resize 监听是长驻回调，不能闭包捕获旧 step/posOf；用 effect 同步最新值
  useEffect(() => {
    stepRef.current = step
  }, [step])
  useEffect(() => {
    posOfRef.current = posOf
  }, [posOf])
  /** 同步执行一帧镜头插值、DOM transform 写入与 Canvas 重绘；需要继续动画则自动预约下一帧 */
  const scheduleDraw = useCallback(() => {
    if (rafRef.current) return
    const frame = (now: number) => {
      rafRef.current = 0
      const cam = camRef.current
      const v = viewportRef.current

      let camMoving = false
      if (cam.ms > 0) {
        const t = Math.min(1, Math.max(0, (now - cam.start) / cam.ms))
        const k = cam.ease(t)
        cam.cur.x = cam.from.x + (cam.to.x - cam.from.x) * k
        cam.cur.y = cam.from.y + (cam.to.y - cam.from.y) * k
        cam.cur.s = cam.from.s + (cam.to.s - cam.from.s) * k
        if (t < 1) {
          camMoving = true
        } else {
          cam.ms = 0
          // 两段式运镜：第一段播完无缝接第二段（锁定推送 = 平移对准 → 推近定格）
          if (cam.next) {
            const seg = cam.next
            cam.next = undefined
            cam.from = { ...cam.cur }
            cam.to = seg.to
            cam.ease = seg.ease
            cam.start = now
            cam.ms = seg.ms
            camMoving = true
          }
        }
      }

      if (worldRef.current) {
        const a = anchorOf(v)
        worldRef.current.style.transform = `translate3d(${a.x}px, ${a.y}px, 0) scale(${cam.cur.s}) translate3d(${-cam.cur.x}px, ${-cam.cur.y}px, 0)`
      }

      const canvas = canvasRef.current
      let ctx = canvasCtxRef.current
      if (!ctx && canvas) {
        ctx = canvas.getContext('2d')
        canvasCtxRef.current = ctx
      }
      const clock = stageRef.current
      if (ctx) drawNetworkCanvas(ctx, world, cam.cur, v, clock, now)

      let netMoving = false
      if (clock.netOn && !clock.still) {
        if (clock.winner !== null) {
          netMoving = now - clock.wonStart < 1700
        } else if (clock.mining) {
          netMoving = now - clock.netStart < 3600 || now - clock.mineStart < 1600
        } else {
          netMoving = now - clock.netStart < 3600
        }
      }

      if (camMoving || netMoving) {
        rafRef.current = requestAnimationFrame(frame)
      }
    }
    rafRef.current = requestAnimationFrame(frame)
  }, [world, camRef, viewportRef])

  const moveCam = useCallback(
    (
      target: CamPose,
      ms: number,
      opts?: {
        ease?: (t: number) => number
        then?: { to: CamPose; ms: number; ease?: (t: number) => number }
      },
    ) => {
      const cam = camRef.current
      if (ms <= 0) {
        cam.cur = { ...target }
        cam.from = { ...target }
        cam.to = { ...target }
        cam.ms = 0
        cam.ease = easeCam
        cam.next = undefined
      } else {
        cam.from = { ...cam.cur }
        cam.to = { ...target }
        cam.ease = opts?.ease ?? easeCam
        cam.start = performance.now()
        cam.ms = ms
        cam.next = opts?.then
          ? { to: opts.then.to, ms: opts.then.ms, ease: opts.then.ease ?? easeCam }
          : undefined
      }
      scheduleDraw()
    },
    [scheduleDraw, camRef],
  )

  /** 快进到最后一步：还没人挖到就以低难度当场比完 */
  const skipToEnd = useCallback(() => {
    setJumped(true)
    setMine((m) => (m?.winner != null ? m : mineFast()))
    focusRef.current = last
    setFocusIdx(last)
    setStep(STEP_READY)
  }, [mineFast, last])

  // 系统减弱动效改为实时监听：打开时立即补齐到 ready；关闭时不反向重播，只影响后续动画
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event: MediaQueryListEvent) => {
      setReduced(event.matches)
      if (event.matches) skipToEnd()
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [skipToEnd])

  // STEP_NET 前横竖屏变化时重建世界；网络已经落下后不再重排用户看到的版面
  useEffect(() => {
    if (step >= STEP_NET) return
    const media = window.matchMedia('(orientation: portrait)')
    const rebuild = () => {
      const next = buildWorld(media.matches)
      setWorld(next)
      setHeads(next.miners.map((m) => minerHeader(visitor, tipHash, m.id)))
      // 开场尚未落网时仍处初始 1.6 倍全景；方向变化后按新版面重新取景
      moveCam(overview(viewportRef.current, next.half, 1.6), 0)
    }
    media.addEventListener('change', rebuild)
    return () => media.removeEventListener('change', rebuild)
  }, [step, visitor, tipHash, moveCam, viewportRef])

  /** 翻看第 i 个区块：镜头飞过去，详情面板换成它 */
  const focusBlock = useCallback(
    (i: number) => {
      const next = (i + total) % total
      focusRef.current = next
      setFocusIdx(next)
      moveCam(closeUp(viewportRef.current, posOf(next)), 800)
    },
    [total, posOf, moveCam, viewportRef],
  )

  /** 开始离场：量出裂缝位置，通知父组件，等过渡结束再通知卸载 */
  const lift = useCallback(() => {
    if (suspended || liftingRef.current) return
    liftingRef.current = true
    const h = window.innerHeight
    const r = blockRefs.current[focusIdx]?.getBoundingClientRect()
    const y = r ? r.top + r.height / 2 : h / 2
    setSeam(Math.min(h * 0.8, Math.max(h * 0.2, y)))
    setLifting(true)
    const receipt: GuestReceipt | null =
      mine && winner !== null
        ? {
            index: last,
            hash: mine.hashes[winner],
            nonce: mine.nonces[winner],
            miner: world.miners[winner].id,
            bits: mine.bits,
          }
        : null
    onLift(receipt)
    liftTimerRef.current = window.setTimeout(onDone, LIFT_MS)
  }, [focusIdx, mine, winner, last, world.miners, onLift, onDone, suspended])

  // 同步 Canvas 像素尺寸（DPR 上限 2，兼顾清晰度与 GPU 填充率）与监听窗口缩放。
  // 关键：这个 effect 不随 step 重跑；否则每次进入新阶段都会用 moveCam(..., 0)
  // 把正在播放的 2.6s 拉远或两段式推近瞬移到终点。
  useEffect(() => {
    const syncCanvas = () => {
      const prev = viewportRef.current
      const v = readViewport()
      const widthDelta = Math.abs(v.w - prev.w)
      const orientationChanged = v.w < v.h !== prev.w < prev.h
      viewportRef.current = v

      const canvas = canvasRef.current
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.round(v.w * dpr)
        canvas.height = Math.round(v.h * dpr)
        let ctx = canvasCtxRef.current
        if (!ctx) {
          ctx = canvas.getContext('2d')
          canvasCtxRef.current = ctx
        }
        if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }

      // 移动端地址栏伸缩只改高度：画布适配，但不重置用户/自动镜头。
      // 只有宽度明显变化或横竖屏切换才重新取景。
      if (widthDelta > 64 || orientationChanged) {
        const stepNow = stepRef.current
        if (orientationChanged && stepNow < STEP_NET) {
          const next = buildWorld(v.w < v.h)
          setWorld(next)
          setHeads(next.miners.map((m) => minerHeader(visitor, tipHash, m.id)))
          moveCam(overview(v, next.half, 1.6), 0)
          return
        }
        if (stepNow >= STEP_READY) {
          moveCam(closeUp(v, posOfRef.current(focusRef.current)), 0)
        } else if (stepNow >= STEP_NET) {
          moveCam(overview(v, world.half), 0)
          return
        }
      }
      scheduleDraw()
    }
    syncCanvas()
    window.addEventListener('resize', syncCanvas)
    return () => {
      window.removeEventListener('resize', syncCanvas)
      cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }
  }, [world, moveCam, scheduleDraw, viewportRef, visitor, tipHash])

  // 时间线：每一步只排一个定时器，step 变了或组件卸载就清掉
  useEffect(() => {
    if (step >= STEP_READY || step === STEP_MINE) return
    const t = window.setTimeout(() => setStep((s) => s + 1), delayAfter(step))
    return () => window.clearTimeout(t)
  }, [step])

  // 记录各阶段启动时间戳 + 触发自动运镜
  useEffect(() => {
    const now = performance.now()
    const clock = stageRef.current
    clock.still = jumped || reduced
    if (step >= STEP_NET && !clock.netOn) {
      clock.netOn = true
      clock.netStart = now
    }
    if (step >= STEP_MINE && !clock.mining) {
      clock.mining = true
      clock.mineStart = now
    }
    if (winner !== null && clock.winner === null) {
      clock.winner = winner
      clock.wonStart = now
    }

    const v = viewportRef.current
    if (step >= STEP_READY) {
      const target = closeUp(v, posOf(focusRef.current))
      if (reduced) {
        moveCam(target, 0) // 减弱动效：瞬时到位
      } else if (jumped) {
        moveCam(target, 600, { ease: easeLock }) // 快进：保持短时长，强减速刹停
      } else {
        // 两段式电影感推送：先平移对准胜者（只动 x/y，缩放不动），再推近锁定——
        // 第二段用 expo-out，快速逼近后末端长而轻地定格，形成"推上去再锁住"的顿挫
        moveCam({ x: target.x, y: target.y, s: camRef.current.cur.s }, 520, {
          then: { to: target, ms: 900, ease: easeLock },
        })
      }
      return
    }
    if (jumped || reduced || step < STEP_NET) {
      scheduleDraw()
      return
    }
    moveCam(overview(v, world.half), step === STEP_NET ? 2600 : 600)
  }, [step, winner, jumped, reduced, posOf, world, moveCam, scheduleDraw, viewportRef, camRef])

  // 挖矿比赛：优先用 Web Worker 离线算哈希；构造失败、脚本加载失败或消息解码失败都回退到主线程时间片
  useEffect(() => {
    if (step !== STEP_MINE) return

    let active = true
    let worker: Worker | null = null
    let raf = 0
    let fallbackStarted = false
    let finished = false
    const startedAt = performance.now()

    /** 后台恢复或超时兜底：直接用快进难度同步比完，凭证规则与自然出块一致 */
    const finishFast = () => {
      if (!active || finished || document.hidden) return
      finished = true
      worker?.terminate()
      worker = null
      cancelAnimationFrame(raf)
      const result = raceSync(heads, FAST_BITS)
      setMine({
        ...result,
        bits: FAST_BITS,
        rate: 0,
        foundMs: performance.now() - startedAt,
      })
      setStep(STEP_WON)
    }

    /** 页面进入后台时立即停止真实挖矿；Worker 状态不可恢复，回前台直接低难度补齐 */
    const onVisibility = () => {
      if (finished) return
      if (document.hidden) {
        worker?.terminate()
        worker = null
        cancelAnimationFrame(raf)
        raf = 0
      } else {
        finishFast()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    const capTimer = window.setTimeout(finishFast, MINE_TOTAL_CAP_MS)

    /** Worker 不可用时的降级路径：零分配 midstate 哈希器 + 每帧最多 2ms，避免移动端首屏长阻塞 */
    const startFallback = () => {
      if (!active || fallbackStarted) return
      fallbackStarted = true
      const n = heads.length
      const hashers = heads.map(createPrefixHasher)
      const nonces = heads.map(() => 0)
      const words = heads.map(() => new Uint32Array(8))
      const calHasher = createPrefixHasher(`${heads[0]}calibrate`)
      const calOut = new Uint32Array(8)
      let probes = 0
      const calStart = performance.now()
      while (performance.now() - calStart < 8) {
        calHasher.hash(probes, calOut)
        probes++
      }
      const rate = Math.round(probes / (Math.max(1, performance.now() - calStart) / 1000))
      let bits = pickBits(rate, MINE_SECONDS)
      let lastRetarget = 0
      let lastReport = 0
      let turn = Math.floor(Math.random() * n)
      const start = performance.now()

      const tick = () => {
        if (!active) return
        const t0 = performance.now()
        let won = -1
        outer: do {
          const k = turn % n
          const burst = 16 + Math.floor(Math.random() * 48)
          for (let b = 0; b < burst; b++) {
            hashers[k].hash(nonces[k], words[k])
            if (meetsTarget(words[k], bits)) {
              won = k
              break outer
            }
            nonces[k]++
          }
          turn++
        } while (performance.now() - t0 < 2)

        const elapsed = performance.now() - start
        // 与 Worker 协议一致：快照里的 hash 对齐当前 nonce（败者停在上一个 nonce 的哈希）
        for (let k = 0; k < n; k++) hashers[k].hash(nonces[k], words[k])
        const snapshot = { nonces: [...nonces], hashes: words.map(toHex), bits, rate }
        if (won >= 0) {
          finished = true
          setMine({ ...snapshot, winner: won, foundMs: elapsed })
          setStep(STEP_WON)
          return
        }
        if (elapsed > RETARGET_AFTER_MS && elapsed - lastRetarget > RETARGET_EVERY_MS) {
          bits = Math.max(FAST_BITS, bits - 2)
          lastRetarget = elapsed
        }
        if (elapsed - lastReport >= 40) {
          lastReport = elapsed
          setMine({ ...snapshot, winner: null, foundMs: null })
        }
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }

    try {
      worker = new Worker(new URL('./mine.worker.ts', import.meta.url), { type: 'module' })
      const failToFallback = () => {
        if (!active || fallbackStarted) return
        worker?.terminate()
        worker = null
        startFallback()
      }
      worker.onerror = failToFallback
      worker.onmessageerror = failToFallback
      worker.onmessage = (e: MessageEvent<MineWorkerMessage>) => {
        if (!active || finished) return
        const msg = e.data
        setMine({
          nonces: msg.nonces,
          hashes: msg.hashes,
          bits: msg.bits,
          rate: msg.rate,
          winner: msg.winner,
          foundMs: msg.foundMs,
        })
        if (msg.type === 'won') {
          finished = true
          worker?.terminate()
          worker = null
          setStep(STEP_WON)
        }
      }
      const req: MineWorkerRequest = {
        heads,
        mineSeconds: MINE_SECONDS,
        retargetAfterMs: RETARGET_AFTER_MS,
        retargetEveryMs: RETARGET_EVERY_MS,
        fastBits: FAST_BITS,
      }
      worker.postMessage(req)
    } catch {
      startFallback()
    }

    return () => {
      active = false
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearTimeout(capTimer)
      worker?.terminate()
      cancelAnimationFrame(raf)
    }
  }, [step, heads])

  // 停在最后一步时把焦点交给"进入"按钮，键盘用户直接回车即可
  useEffect(() => {
    if (ready) enterRef.current?.focus()
  }, [ready])

  // 全局按键：没播完时任意键快进；播完后 ← → ↑ ↓ 翻看区块，Enter 进入
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (suspended) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (!ready) {
        // 只有明确的确认/取消键才快进；Tab、Shift 与普通字符键不能误触
        if ((e.key !== ' ' && e.key !== 'Enter' && e.key !== 'Escape') || e.shiftKey) return
        e.preventDefault()
        skipToEnd()
        return
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault()
        focusBlock(focusIdx + 1)
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        focusBlock(focusIdx - 1)
      } else if (e.key === 'Enter') {
        if (e.target instanceof Element && e.target.closest('.gate__chip, .gate__enter, .gate__skip')) return
        e.preventDefault()
        lift()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, lift, skipToEnd, focusBlock, focusIdx, suspended])

  // 滚轮缩放：以指针所在的世界坐标为不动点，直接修改 camRef 不触发 React 重渲染
  useEffect(() => {
    const el = gateRef.current
    if (!el || !ready) return
    const onWheel = (e: WheelEvent) => {
      if (suspended) return
      e.preventDefault()
      const v = viewportRef.current
      const a = anchorOf(v)
      const cur = camRef.current.cur
      const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, cur.s * Math.exp(-e.deltaY * 0.0015)))
      const wx = cur.x + (e.clientX - a.x) / cur.s
      const wy = cur.y + (e.clientY - a.y) / cur.s
      moveCam({ x: wx - (e.clientX - a.x) / s, y: wy - (e.clientY - a.y) / s, s }, 0)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [ready, moveCam, suspended, viewportRef, camRef])

  // 开场在场时锁住底下主页的滚动
  useEffect(() => {
    const root = document.documentElement
    const prev = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = prev
    }
  }, [])

  // 卸载时收回离场定时器，避免它越过卸载继续驱动父组件的状态机
  useEffect(() => {
    return () => {
      if (liftTimerRef.current !== null) window.clearTimeout(liftTimerRef.current)
    }
  }, [])

  /** 拖拽平移 + 双指捏合缩放：直接改 camRef 并预约 rAF 重绘，零 React 重渲染 */
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (suspended || !ready || (e.target as HTMLElement).closest('.gate__hud, .gate__skip')) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const cur = camRef.current.cur

    if (pointersRef.current.size === 1) {
      suppressClickRef.current = false
      pinchRef.current = null
      dragRef.current = { px: e.clientX, py: e.clientY, cx: cur.x, cy: cur.y, moved: false }
    } else if (pointersRef.current.size === 2) {
      for (const id of pointersRef.current.keys()) {
        try {
          e.currentTarget.setPointerCapture(id)
        } catch {
          // 指针已释放或不支持捕获时忽略，捏合仍可继续
        }
      }
      const [p1, p2] = [...pointersRef.current.values()]
      const mx = (p1.x + p2.x) / 2
      const my = (p1.y + p2.y) / 2
      const a = anchorOf(viewportRef.current)
      dragRef.current = null
      pinchRef.current = {
        dist: Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
        cx: cur.x,
        cy: cur.y,
        s: cur.s,
        wx: cur.x + (mx - a.x) / cur.s,
        wy: cur.y + (my - a.y) / cur.s,
      }
      suppressClickRef.current = true
      setDragging(true)
    }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (suspended || !pointersRef.current.has(e.pointerId)) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const [p1, p2] = [...pointersRef.current.values()]
      const dist = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y))
      const mx = (p1.x + p2.x) / 2
      const my = (p1.y + p2.y) / 2
      const a = anchorOf(viewportRef.current)
      const pin = pinchRef.current
      const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, pin.s * (dist / pin.dist)))
      moveCam({ x: pin.wx - (mx - a.x) / s, y: pin.wy - (my - a.y) / s, s }, 0)
      return
    }

    const d = dragRef.current
    if (!d) return
    const dx = e.clientX - d.px
    const dy = e.clientY - d.py
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    if (!d.moved) {
      d.moved = true
      setDragging(true)
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // 某些触摸场景下指针已释放则忽略
      }
    }
    const s = camRef.current.cur.s
    moveCam({ x: d.cx - dx / s, y: d.cy - dy / s, s }, 0)
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (suspended) return
    pointersRef.current.delete(e.pointerId)
    if (pointersRef.current.size === 1) {
      const [rem] = [...pointersRef.current.values()]
      const cur = camRef.current.cur
      pinchRef.current = null
      dragRef.current = { px: rem.x, py: rem.y, cx: cur.x, cy: cur.y, moved: true }
      return
    }
    if (dragRef.current?.moved || pinchRef.current) suppressClickRef.current = true
    dragRef.current = null
    pinchRef.current = null
    setDragging(false)
  }

  /** 点区块：拖拽结束时的那次 click 不算 */
  const onBlockClick = (i: number) => {
    if (suspended) return
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    if (ready) focusBlock(i)
  }

  const typed = COMMAND.slice(0, Math.min(step, TYPED_END))
  const netOn = step >= STEP_NET
  const mining = step >= STEP_MINE

  const visitorBlock: Block | null =
    mine && winner !== null
      ? {
          ...visitor,
          prev: tipHash,
          nonce: mine.nonces[winner],
          hash: mine.hashes[winner],
          miner: world.miners[winner].id,
        }
      : null
  const blocks: (Block | null)[] = [...history, visitorBlock]
  const focused = found ? blocks[focusIdx] : null
  const attempts = mine ? mine.nonces.reduce((sum, x) => sum + x, 0) : 0

  const gateClass = [
    'gate',
    lifting ? 'gate--lifting' : '',
    jumped || reduced ? 'gate--still' : '',
    ready ? 'gate--ready' : '',
    dragging ? 'gate--dragging' : '',
  ].join(' ')

  return (
    <div
      ref={gateRef}
      className={gateClass}
      style={seam === null ? undefined : ({ '--seam': `${seam}px` } as CSSProperties)}
      role="dialog"
      aria-modal="true"
      inert={suspended}
      aria-label="入场动画"
      onClick={(e) => {
        // 控制按钮自己的 click 不能冒泡成「点背景快进」
        if (!suspended && !ready && !(e.target as HTMLElement).closest('.gate__hud, .gate__skip')) skipToEnd()
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* 幕布的上下两半和中间那道裂缝 */}
      <div className="gate__half gate__half--top" aria-hidden="true" />
      <div className="gate__half gate__half--bottom" aria-hidden="true" />
      <div className="gate__seam" aria-hidden="true" />

      <p className="visually-hidden" role="status">
        {ready ? '区块已挖出，按 Enter 进入' : ''}
      </p>

      <div className="gate__stage">
        {/* ---------- 屏幕空间网络图层（Canvas） ---------- */}
        <canvas ref={canvasRef} className="net-canvas" aria-hidden="true" />

        {/* ---------- 世界图层：区块卡片，由 rAF 驱动 transform ---------- */}
        <div ref={worldRef} className="world">
          {/* 历史区块 #0..#3 */}
          {netOn &&
            history.map((b, i) => {
              const pos = world.blocks[i]
              const from = world.from[i]
              const style = {
                left: pos.x,
                top: pos.y,
                '--dx': `${from.x * 1100}px`,
                '--dy': `${from.y * 800}px`,
                animationDelay: `${blockDelay(i)}s`,
              } as CSSProperties
              return (
                <button
                  key={i}
                  ref={(el) => {
                    blockRefs.current[i] = el
                  }}
                  type="button"
                  className={['block', ready && i === focusIdx ? 'block--focus' : ''].join(' ')}
                  style={style}
                  tabIndex={-1}
                  onClick={() => onBlockClick(i)}
                >
                  <span className="block__top">
                    <span>#{i}</span>
                    <span>{b.date}</span>
                  </span>
                  <span className="block__title">{breakable(b.title)}</span>
                  <span className="block__meta">
                    <span>
                      <em>prev</em> <Hash value={b.prev} short />
                    </span>
                    <span>
                      <em>hash</em> <Hash value={b.hash} short />
                    </span>
                    <span>
                      <em>nonce</em> {b.nonce.toLocaleString('en-US')}
                    </span>
                  </span>
                </button>
              )
            })}

          {/* 候选区块 #4：每个矿工一张，同时在挖；胜者成为正式的 #4，其余作废 */}
          {mining &&
            world.miners.map((m, k) => {
              const won = k === winner
              const lost = found && !won
              const hash = mine?.hashes[k]
              return (
                <button
                  key={`miner-${m.id}`}
                  ref={
                    won
                      ? (el) => {
                          blockRefs.current[last] = el
                        }
                      : undefined
                  }
                  type="button"
                  className={[
                    'block',
                    'block--live',
                    won ? 'block--won' : '',
                    lost ? 'block--lost' : '',
                    ready && won && focusIdx === last ? 'block--focus' : '',
                  ].join(' ')}
                  style={{ left: m.x, top: m.y, animationDelay: `${k * 0.12}s` }}
                  tabIndex={-1}
                  aria-hidden={lost || undefined}
                  onClick={() => won && onBlockClick(last)}
                >
                  <span className="block__top">
                    <span>#{last}</span>
                    <span>{visitor.date}</span>
                  </span>
                  <span className="block__title">{visitor.title}</span>
                  <span className="block__meta">
                    <span>
                      <em>prev</em> <Hash value={tipHash} short />
                    </span>
                    <span>
                      <em>hash</em> {hash ? <Hash value={hash} short /> : '…'}
                    </span>
                    <span>
                      <em>nonce</em> {(mine?.nonces[k] ?? 0).toLocaleString('en-US')}
                    </span>
                    <span>
                      <em>miner</em> {m.id}
                    </span>
                  </span>
                </button>
              )
            })}
        </div>

        {/* ---------- 屏幕图层：左上元信息 ---------- */}
        <div className="container gate__meta">
          <p className="gate__line">
            <span className="gate__prompt" aria-hidden="true">
              ~ %
            </span>{' '}
            {typed}
            {step < TYPED_END && <span className="gate__caret" aria-hidden="true" />}
          </p>
          <p className={`gate__line gate__line--soft ${reveal(netOn)}`}>
            连接 {world.peers.length} 个节点，同步 {history.length} 个区块
          </p>
        </div>

        {/* ---------- 屏幕图层：底部面板（挖矿竞争读数 / 区块详情 / 翻看与进入） ---------- */}
        <div className={`container gate__hud ${reveal(mining)}`}>
          {focused ? (
            <div className="inspect" key={focusIdx}>
              <div className="inspect__main">
                <p className="inspect__label">
                  #{focused.index}　{focused.date}
                </p>
                <p className="inspect__title">{breakable(focused.title)}</p>
              </div>
              <dl className="inspect__meta">
                <div>
                  <dt>hash</dt>
                  <dd>
                    <Hash value={focused.hash} />
                  </dd>
                </div>
                <div className="inspect__prev">
                  <dt>prev</dt>
                  <dd>
                    <Hash value={focused.prev} />
                  </dd>
                </div>
                <div>
                  <dt>nonce</dt>
                  <dd>
                    {focused.nonce.toLocaleString('en-US')}
                    {focused.index === last && mine?.foundMs != null && (
                      <span className="inspect__note">
                        {'  '}{(mine.foundMs / 1000).toFixed(2)} 秒挖出，难度 {mine.bits} bits
                      </span>
                    )}
                  </dd>
                </div>
                {focused.miner && (
                  <div>
                    <dt>miner</dt>
                    <dd>
                      {focused.miner}
                      <span className="inspect__note">
                        {'  '}{world.miners.length} 个矿工中最先挖出
                      </span>
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          ) : (
            <div className="inspect inspect--mining" aria-hidden="true">
              <div className="inspect__main">
                <p className="inspect__label">
                  {world.miners.length} 个矿工在抢 #{last}，合计尝试
                </p>
                <p className="inspect__nonce">{attempts.toLocaleString('en-US')}</p>
              </div>
              <div className="inspect__meta">
                <ul className="race">
                  {world.miners.map((m, k) => (
                    <li key={m.id}>
                      <span className="race__id">{m.id}</span>
                      <span className="race__nonce">{(mine?.nonces[k] ?? 0).toLocaleString('en-US')}</span>
                      <span className="race__hash">{mine ? <Hash value={mine.hashes[k]} /> : '…'}</span>
                    </li>
                  ))}
                </ul>
                <p className="inspect__note">
                  {mine
                    ? `目标 < ${targetPrefix(mine.bits)}…　${mine.rate.toLocaleString('en-US')} H/s`
                    : '校准算力中…'}
                </p>
              </div>
            </div>
          )}

          <div className={`gate__bar ${reveal(ready)}`}>
            <nav className="gate__index" aria-label="区块索引">
              {blocks.map((b, i) => (
                <button
                  key={i}
                  type="button"
                  className="gate__chip"
                  aria-current={i === focusIdx ? 'true' : undefined}
                  aria-label={b ? `查看区块 #${i} ${b.title}` : `区块 #${i}`}
                  onClick={() => focusBlock(i)}
                >
                  #{i}
                </button>
              ))}
            </nav>
            <p className="gate__hint" aria-hidden="true">
              <span className="gate__hint-keys">← → 翻看，拖拽平移，滚轮缩放</span>
              <span className="gate__hint-touch">拖动平移，双指缩放，点区块查看</span>
            </p>
            <button ref={enterRef} className="btn gate__enter" type="button" onClick={lift}>
              进入主页
            </button>
          </div>
        </div>
      </div>

      <div className="gate__top-actions">
        {onBackToPortal && (
          <button className="gate__skip" type="button" onClick={onBackToPortal}>
            切换入口
          </button>
        )}
        <button className="gate__skip" type="button" onClick={lift}>
          直接进入
        </button>
      </div>
    </div>
  )
}

export default Gate
