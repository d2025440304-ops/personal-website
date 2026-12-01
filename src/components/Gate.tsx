import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { sha256, toHex } from './sha256'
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
import { blockDelay, buildWorld, type Point } from './network'
import './Gate.css'

/**
 * 开场：区块网络
 *   1. 左上角打出 ssh 命令
 *   2. 几十个 P2P 节点从四面八方飞入、交错连线；我的四个仓库作为区块随机散落其间，
 *      按 prev 关系连成一条折线（日期是各仓库的首次提交日期）。版面每次进站都不同
 *   3. 镜头停在全景：散在各处的几个矿工同时挖访客块 #4，每个矿工把自己的 id 写进区块头，
 *      各自的 nonce 和哈希都在跳，底部是实时的竞争读数
 *   4. 谁先挖到谁胜出（真随机）：胜者封存、接上链、向邻居广播，其余候选块作废
 *   5. 镜头推到胜者身上锁定；之后可以翻看：点区块、← → 键、拖拽平移、滚轮缩放、底部的区块索引；
 *      按 Enter 进入主页
 *
 * 版面数据在 network.ts，区块与出块规则在 chain.ts，哈希在 sha256.ts。
 * 动画没播完时按任意键或点击屏幕会快进；右上角"直接进入"可以立刻离开；
 * 系统开启"减弱动效"时直接停在最后一步。
 */

const COMMAND = 'ssh guest@dbexy.me'

// 期望出块时间（秒）：所有矿工合计的期望尝试次数是 2^bits，所以比赛时长和矿工数无关
const MINE_SECONDS = 2.6
// 超过这么久还没挖到，每隔一段时间把难度下调 2 位
const RETARGET_AFTER_MS = 4400
const RETARGET_EVERY_MS = 700
// 每帧挖矿最多占用的毫秒数，剩下的时间留给渲染
const FRAME_BUDGET_MS = 9
// 快进时用的难度：约 4000 次尝试，几毫秒内完成
const FAST_BITS = 12

// step：0..COMMAND.length 是命令打到第几个字，之后每 +1 进入下一段
const TYPED_END = COMMAND.length
const STEP_NET = TYPED_END + 1 // 网络成形，历史区块落位
const STEP_MINE = STEP_NET + 1 // 全景下多个矿工同时挖（由挖矿循环推进到下一步）
const STEP_WON = STEP_MINE + 1 // 有人挖到：胜者封存、接上链、广播，其余候选块作废
const STEP_READY = STEP_WON + 1 // 镜头推到胜者锁定；可以翻看、可以进入

// 离场总时长，和 Gate.css 里幕布的过渡（延迟 + 时长）保持一致
const LIFT_MS = 1100

// 镜头缩放的范围（滚轮）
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

/** 镜头：看向世界坐标 (x, y)，缩放 s；ms 是过渡时长，0 表示立刻跟手 */
type Cam = { x: number; y: number; s: number; ms: number }

type Viewport = { w: number; h: number }

const readViewport = (): Viewport => ({ w: window.innerWidth, h: window.innerHeight })

const isCompact = (v: Viewport) => v.w <= 720

/** 镜头在屏幕上的锚点：移动端偏上避开底部面板，桌面端居中略偏上 */
const anchorOf = (v: Viewport) => ({
  x: v.w / 2,
  y: isCompact(v) ? v.h * 0.36 : v.h * 0.42,
})

/** 总览镜头：把所有卡片装进顶部元信息和底部面板之间的视窗里 */
const overview = (v: Viewport, half: { w: number; h: number }, ms: number, zoom = 1): Cam => {
  if (isCompact(v)) {
    const availW = Math.max(240, v.w - 32)
    const availH = Math.max(220, v.h - 320)
    return {
      x: 0,
      y: 0,
      s: Math.min(availW / (half.w * 2 + 40), availH / (half.h * 2 + 40)) * zoom,
      ms,
    }
  }
  return {
    x: 0,
    y: 0,
    s: Math.min(v.w / (half.w * 2 + 160), (v.h * 0.54) / (half.h * 2 + 60)) * zoom,
    ms,
  }
}

/** 特写镜头：对准世界里的某一点 */
const closeUp = (v: Viewport, p: Point, ms: number): Cam => ({
  ...p,
  s: isCompact(v)
    ? Math.min(0.94, (v.w - 40) / 300, Math.max(180, v.h - 330) / 215)
    : Math.min(1.05, v.w / 440),
  ms,
})

type Props = {
  /** 幕布开始收起时调用：父组件在这里放开首屏动画、记下已入场与本次挖出的区块凭证 */
  onLift: (receipt: GuestReceipt | null) => void
  /** 幕布完全收起后调用：父组件在这里卸载本组件 */
  onDone: () => void
}

function Gate({ onLift, onDone }: Props) {
  // 只算一次的数据：历史区块、访客块输入、这次进站的网络版面、每个矿工的候选区块头
  const [history] = useState(buildHistory)
  const [visitor] = useState(visitorInput)
  const [world] = useState(() => buildWorld(window.innerWidth < window.innerHeight))
  const last = history.length // 访客块的序号
  const tipHash = history[last - 1].hash
  const [heads] = useState(() => world.miners.map((m) => minerHeader(visitor, tipHash, m.id)))

  /** 以低难度一口气比完，返回最终状态（快进和减弱动效共用） */
  const mineFast = useCallback((): MineState => {
    const t0 = performance.now()
    const r = raceSync(heads, FAST_BITS)
    return { ...r, bits: FAST_BITS, rate: 0, foundMs: performance.now() - t0 }
  }, [heads])

  const [reduced] = useState(prefersReducedMotion)
  const [step, setStep] = useState(reduced ? STEP_READY : 0)
  const [mine, setMine] = useState<MineState | null>(() => (reduced ? mineFast() : null))
  // 是否被快进过：快进时跳过封存闪光，所有延迟动画立刻到位
  const [jumped, setJumped] = useState(false)
  const [viewport, setViewport] = useState(readViewport)
  const [cam, setCam] = useState<Cam>(() =>
    reduced && mine?.winner != null
      ? closeUp(readViewport(), world.miners[mine.winner], 0)
      : overview(readViewport(), world.half, 0, 1.6),
  )
  // 正在查看的区块；默认是访客块。ref 版本给运镜 effect 读，避免它随翻看重跑
  const [focusIdx, setFocusIdx] = useState(last)
  const focusRef = useRef(last)
  const [dragging, setDragging] = useState(false)
  const [lifting, setLifting] = useState(false)
  // 幕布裂开的位置（px），离场时按当前查看的区块位置量出来
  const [seam, setSeam] = useState<number | null>(null)

  const gateRef = useRef<HTMLDivElement>(null)
  const blockRefs = useRef<(HTMLButtonElement | null)[]>([])
  const enterRef = useRef<HTMLButtonElement>(null)
  // 用 ref 防重入：按钮的原生回车和全局 keydown 可能在同一次按键里各触发一次
  const liftingRef = useRef(false)
  // 拖拽与双指缩放：记录当前所有按下的指针；单指平移，双指捏合缩放
  const pointersRef = useRef<Map<number, Point>>(new Map())
  const dragRef = useRef<{ px: number; py: number; cx: number; cy: number; moved: boolean } | null>(null)
  const pinchRef = useRef<{ dist: number; cx: number; cy: number; s: number; wx: number; wy: number } | null>(null)
  const suppressClickRef = useRef(false)

  const ready = step >= STEP_READY
  const winner = mine?.winner ?? null
  const found = winner !== null
  const total = last + 1 // 链上区块总数（含访客块）

  /** 第 i 个区块在世界里的位置；访客块就在胜出矿工那里 */
  const posOf = useCallback(
    (i: number): Point => (i < last ? world.blocks[i] : world.miners[winner ?? 0]),
    [world, last, winner],
  )

  /** 快进到最后一步：还没人挖到就以低难度当场比完 */
  const skipToEnd = useCallback(() => {
    setJumped(true)
    setMine((m) => (m?.winner != null ? m : mineFast()))
    focusRef.current = last
    setFocusIdx(last)
    setStep(STEP_READY)
  }, [mineFast, last])

  /** 翻看第 i 个区块：镜头飞过去，详情面板换成它 */
  const focusBlock = useCallback(
    (i: number) => {
      const next = (i + total) % total
      focusRef.current = next
      setFocusIdx(next)
      setCam(closeUp(readViewport(), posOf(next), 800))
    },
    [total, posOf],
  )

  /** 开始离场：量出裂缝位置，通知父组件，等过渡结束再通知卸载 */
  const lift = useCallback(() => {
    if (liftingRef.current) return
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
    window.setTimeout(onDone, LIFT_MS)
  }, [focusIdx, mine, winner, last, world.miners, onLift, onDone])

  // 时间线：每一步只排一个定时器，step 变了或组件卸载就清掉
  useEffect(() => {
    if (step >= STEP_READY || step === STEP_MINE) return
    const t = window.setTimeout(() => setStep((s) => s + 1), delayAfter(step))
    return () => window.clearTimeout(t)
  }, [step])

  // 自动运镜：网络成形后一直停在全景，直到胜者揭晓才推进去锁定；之后窗口变化时重新对准
  useEffect(() => {
    if (step >= STEP_READY) {
      setCam(closeUp(viewport, posOf(focusRef.current), reduced ? 0 : jumped ? 600 : 1300))
      return
    }
    if (jumped || reduced || step < STEP_NET) return
    setCam(overview(viewport, world.half, step === STEP_NET ? 2600 : 600))
  }, [step, viewport, jumped, reduced, posOf, world])

  // 窗口尺寸变化：记下新尺寸，运镜按新尺寸重新取景
  useEffect(() => {
    const onResize = () => setViewport(readViewport())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // 挖矿比赛：每帧在预算时间内让各矿工轮流算哈希，谁先满足难度谁赢
  useEffect(() => {
    if (step !== STEP_MINE) return
    const n = heads.length
    const nonces = heads.map(() => 0)
    const words = heads.map((h) => sha256(h + 0))

    // 先花 30ms 测一下这台设备的算力（用一串不参赛的输入），据此定难度
    let probes = 0
    const calStart = performance.now()
    while (performance.now() - calStart < 30) {
      sha256(`${heads[0]}calibrate${probes}`)
      probes++
    }
    const rate = Math.round(probes / ((performance.now() - calStart) / 1000))
    let bits = pickBits(rate, MINE_SECONDS)
    let lastRetarget = 0
    let turn = Math.floor(Math.random() * n)
    const start = performance.now()
    let raf = 0

    const tick = () => {
      const t0 = performance.now()
      let won = -1
      outer: do {
        const k = turn % n
        // 每个矿工每轮随机试一小段，算力期望一致，但进度各自略有先后
        const burst = 16 + Math.floor(Math.random() * 48)
        for (let b = 0; b < burst; b++) {
          words[k] = sha256(heads[k] + nonces[k])
          if (meetsTarget(words[k], bits)) {
            won = k
            break outer
          }
          nonces[k]++
        }
        turn++
      } while (performance.now() - t0 < FRAME_BUDGET_MS)

      const elapsed = performance.now() - start
      const snapshot = { nonces: [...nonces], hashes: words.map(toHex), bits, rate }
      if (won >= 0) {
        setMine({ ...snapshot, winner: won, foundMs: elapsed })
        setStep(STEP_WON)
        return
      }

      // 久挖不出：像真实区块链的难度调整一样，把目标放宽
      if (elapsed > RETARGET_AFTER_MS && elapsed - lastRetarget > RETARGET_EVERY_MS) {
        bits = Math.max(FAST_BITS, bits - 2)
        lastRetarget = elapsed
      }

      setMine({ ...snapshot, winner: null, foundMs: null })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [step, heads])

  // 停在最后一步时把焦点交给"进入"按钮，键盘用户直接回车即可
  useEffect(() => {
    if (ready) enterRef.current?.focus()
  }, [ready])

  // 全局按键：没播完时任意键快进；播完后 ← → ↑ ↓ 翻看区块，Enter 进入
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!ready) {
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
        // 焦点在底部按钮上时交给按钮自己（索引按钮是"查看"，进入按钮是"进入"）；
        // 其余情况（包括焦点在刚点过的区块卡片上）一律进入主页
        if (e.target instanceof Element && e.target.closest('.gate__chip, .gate__enter, .gate__skip')) return
        e.preventDefault()
        lift()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, lift, skipToEnd, focusBlock, focusIdx])

  // 滚轮缩放：以指针所在的世界坐标为不动点；必须用非被动监听才能阻止页面滚动
  useEffect(() => {
    const el = gateRef.current
    if (!el || !ready) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const a = anchorOf(readViewport())
      setCam((c) => {
        const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, c.s * Math.exp(-e.deltaY * 0.0015)))
        const wx = c.x + (e.clientX - a.x) / c.s
        const wy = c.y + (e.clientY - a.y) / c.s
        return { x: wx - (e.clientX - a.x) / s, y: wy - (e.clientY - a.y) / s, s, ms: 0 }
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [ready])

  // 开场在场时锁住底下主页的滚动
  useEffect(() => {
    const root = document.documentElement
    const prev = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = prev
    }
  }, [])

  /** 拖拽平移 + 双指捏合缩放：单指移动超过 4px 算拖拽，双指以两指中点为不动点缩放 */
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!ready || (e.target as HTMLElement).closest('.gate__hud, .gate__skip')) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointersRef.current.size === 1) {
      suppressClickRef.current = false
      pinchRef.current = null
      dragRef.current = { px: e.clientX, py: e.clientY, cx: cam.x, cy: cam.y, moved: false }
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = [...pointersRef.current.values()]
      const mx = (p1.x + p2.x) / 2
      const my = (p1.y + p2.y) / 2
      const a = anchorOf(readViewport())
      dragRef.current = null
      pinchRef.current = {
        dist: Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
        cx: cam.x,
        cy: cam.y,
        s: cam.s,
        wx: cam.x + (mx - a.x) / cam.s,
        wy: cam.y + (my - a.y) / cam.s,
      }
      suppressClickRef.current = true
      setDragging(true)
    }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const [p1, p2] = [...pointersRef.current.values()]
      const dist = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y))
      const mx = (p1.x + p2.x) / 2
      const my = (p1.y + p2.y) / 2
      const a = anchorOf(readViewport())
      const pin = pinchRef.current
      const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, pin.s * (dist / pin.dist)))
      setCam({ x: pin.wx - (mx - a.x) / s, y: pin.wy - (my - a.y) / s, s, ms: 0 })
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
    setCam((c) => ({ ...c, x: d.cx - dx / c.s, y: d.cy - dy / c.s, ms: 0 }))
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId)
    if (pointersRef.current.size === 1) {
      // 双指变单指：用剩下那根手指续接平移，避免画面跳动
      const [rem] = [...pointersRef.current.values()]
      pinchRef.current = null
      dragRef.current = { px: rem.x, py: rem.y, cx: cam.x, cy: cam.y, moved: true }
      return
    }
    if (dragRef.current?.moved || pinchRef.current) suppressClickRef.current = true
    dragRef.current = null
    pinchRef.current = null
    setDragging(false)
  }

  /** 点区块：拖拽结束时的那次 click 不算 */
  const onBlockClick = (i: number) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    if (ready) focusBlock(i)
  }

  const typed = COMMAND.slice(0, Math.min(step, TYPED_END))
  const netOn = step >= STEP_NET
  const mining = step >= STEP_MINE
  const tail = world.blocks[last - 1]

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

  const a = anchorOf(viewport)
  const worldStyle: CSSProperties = {
    transform: `translate(${a.x}px, ${a.y}px) scale(${cam.s}) translate(${-cam.x}px, ${-cam.y}px)`,
    transitionDuration: `${cam.ms}ms`,
  }

  const gateClass = [
    'gate',
    lifting ? 'gate--lifting' : '',
    jumped || reduced ? 'gate--still' : '',
    ready ? 'gate--ready' : '',
    dragging ? 'gate--dragging' : '',
  ].join(' ')

  // SVG 画布比卡片外框再大一圈，装得下外围的节点
  const pad = 400
  const svgBox = { x: -world.half.w - pad, y: -world.half.h - pad, w: world.half.w * 2 + pad * 2, h: world.half.h * 2 + pad * 2 }

  return (
    <div
      ref={gateRef}
      className={gateClass}
      style={seam === null ? undefined : ({ '--seam': `${seam}px` } as CSSProperties)}
      role="dialog"
      aria-modal="true"
      aria-label="入场动画"
      onClick={() => !ready && skipToEnd()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* 幕布的上下两半和中间那道裂缝 */}
      <div className="gate__half gate__half--top" aria-hidden="true" />
      <div className="gate__half gate__half--bottom" aria-hidden="true" />
      <div className="gate__seam" aria-hidden="true" />

      <div className="gate__stage">
        {/* ---------- 世界图层：网络 + 区块，镜头就是对它做平移缩放 ---------- */}
        <div className="world" style={worldStyle}>
          {netOn && (
            <svg
              className="net"
              viewBox={`${svgBox.x} ${svgBox.y} ${svgBox.w} ${svgBox.h}`}
              style={{ left: svgBox.x, top: svgBox.y, width: svgBox.w, height: svgBox.h }}
              aria-hidden="true"
            >
              {world.edges
                .filter((e) => e.miner === null || mining)
                .map((e, i) => {
                  const lost = found && e.miner !== null && e.miner !== winner
                  const broadcast = found && e.miner !== null && e.miner === winner
                  return (
                    <g key={i} className={lost ? 'net__lost' : undefined}>
                      <line
                        className="net__edge"
                        x1={e.a.x}
                        y1={e.a.y}
                        x2={e.b.x}
                        y2={e.b.y}
                        pathLength={1}
                        style={{ animationDelay: `${e.delay}s` }}
                      />
                      {e.gossip && !found && (
                        <line
                          className="net__gossip"
                          x1={e.a.x}
                          y1={e.a.y}
                          x2={e.b.x}
                          y2={e.b.y}
                          pathLength={1}
                          style={{ animationDelay: `${e.delay + 0.5}s` }}
                        />
                      )}
                      {/* 胜者把新块广播给邻居：光点从胜者（e.a）出发往外跑到邻居（e.b） */}
                      {broadcast && (
                        <line
                          className="net__broadcast"
                          x1={e.a.x}
                          y1={e.a.y}
                          x2={e.b.x}
                          y2={e.b.y}
                          pathLength={1}
                          style={{ animationDelay: '0.2s' }}
                        />
                      )}
                    </g>
                  )
                })}

              {/* 区块之间的 prev 链：比网络连线更亮，下一块落位时描出 */}
              {world.blocks.slice(1).map((p, i) => {
                const from = world.blocks[i]
                return (
                  <line
                    key={`link-${i}`}
                    className="net__link"
                    x1={from.x}
                    y1={from.y}
                    x2={p.x}
                    y2={p.y}
                    pathLength={1}
                    style={{ animationDelay: `${blockDelay(i + 1) + 0.35}s` }}
                  />
                )
              })}
              {/* 胜者挖到后才接上链尾 */}
              {winner !== null && (
                <line
                  className="net__link"
                  x1={tail.x}
                  y1={tail.y}
                  x2={world.miners[winner].x}
                  y2={world.miners[winner].y}
                  pathLength={1}
                  style={{ animationDelay: '0.15s' }}
                />
              )}

              {world.peers.map((p, i) => (
                <g
                  key={i}
                  className="net__peer"
                  style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, animationDelay: `${p.delay}s` } as CSSProperties}
                >
                  <circle className="net__halo" cx={p.x} cy={p.y} r={p.r * 4} />
                  <circle className="net__dot" cx={p.x} cy={p.y} r={p.r} />
                </g>
              ))}
            </svg>
          )}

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
                  aria-label={`区块 #${b.index} ${b.title}`}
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
                  aria-label={won ? `区块 #${last} ${visitor.title}` : `候选区块 #${last}，矿工 ${m.id} 挖矿中`}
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
                        {'  '}found in {(mine.foundMs / 1000).toFixed(2)} s, difficulty {mine.bits} bits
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
                        {'  '}first of {world.miners.length} peers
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
                    ? `target < ${targetPrefix(mine.bits)}…   ${mine.rate.toLocaleString('en-US')} H/s`
                    : 'calibrating…'}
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

      <button className="gate__skip" type="button" onClick={lift}>
        直接进入
      </button>
    </div>
  )
}

export default Gate
