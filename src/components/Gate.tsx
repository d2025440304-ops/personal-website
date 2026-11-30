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
  header,
  meetsTarget,
  mineSync,
  pickBits,
  targetPrefix,
  visitorInput,
  type Block,
} from './chain'
import { BLOCK_FROM, BLOCK_POS, WORLD, blockDelay, buildNetwork } from './network'
import './Gate.css'

/**
 * 开场：区块网络
 *   1. 左上角打出 ssh 命令
 *   2. 几十个 P2P 节点从四面八方飞入、交错连线；我的四个仓库作为区块散落其间，
 *      按 prev 关系连成一条折线（日期是各仓库的首次提交日期）
 *   3. 镜头推到第五块（访客自己）现场挖矿：nonce 飞速跳动，直到 SHA-256 前 N 位为 0
 *   4. 挖到后封存，镜头拉远，光点沿整条链从创世块流到访客块（全链校验），再推回定格在访客块
 *   5. 定格后可以翻看：点区块、← → 键、拖拽平移、滚轮缩放、底部的区块索引；按 Enter 进入主页
 *
 * 版面数据在 network.ts，区块与出块规则在 chain.ts，哈希在 sha256.ts。
 * 动画没播完时按任意键或点击屏幕会快进；右上角"直接进入"可以立刻离开；
 * 系统开启"减弱动效"时直接停在最后一步。
 */

const COMMAND = 'ssh guest@dbexy.me'

// 期望出块时间（秒）
const MINE_SECONDS = 1.9
// 超过这么久还没挖到，每隔一段时间把难度下调 2 位
const RETARGET_AFTER_MS = 3600
const RETARGET_EVERY_MS = 700
// 每帧挖矿最多占用的毫秒数，剩下的时间留给渲染
const FRAME_BUDGET_MS = 9
// 快进时用的难度：约 4000 次尝试，几毫秒内完成
const FAST_BITS = 12

// step：0..COMMAND.length 是命令打到第几个字，之后每 +1 进入下一段
const TYPED_END = COMMAND.length
const STEP_NET = TYPED_END + 1 // 网络成形，历史区块落位
const STEP_MINE = STEP_NET + 1 // 推到访客块挖矿（由挖矿循环推进到下一步）
const STEP_SEALED = STEP_MINE + 1 // 封存，拉远看全链校验
const STEP_SETTLE = STEP_SEALED + 1 // 推回访客块定格
const STEP_READY = STEP_SETTLE + 1 // 可以翻看、可以进入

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
  if (step === STEP_SEALED) return 1800 // 等校验光点走完全链
  return 1000 // 推回定格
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
  nonce: number
  hash: string
  bits: number
  rate: number
  /** 找到时的用时（毫秒）；没找到为 null */
  foundMs: number | null
}

/** 镜头：看向世界坐标 (x, y)，缩放 s；ms 是过渡时长，0 表示立刻跟手 */
type Cam = { x: number; y: number; s: number; ms: number }

type Viewport = { w: number; h: number }

const readViewport = (): Viewport => ({ w: window.innerWidth, h: window.innerHeight })

/** 总览镜头：把整张网络装进屏幕 */
const overview = (v: Viewport, ms: number, zoom = 1): Cam => ({
  x: 0,
  y: 0,
  s: Math.min(v.w / (WORLD.w * 2 + 240), v.h / (WORLD.h * 2 + 200)) * zoom,
  ms,
})

/** 特写镜头：对准第 i 个区块 */
const closeUp = (v: Viewport, i: number, ms: number): Cam => ({
  ...BLOCK_POS[i],
  s: Math.min(1.05, v.w / 440),
  ms,
})

/** 镜头在屏幕上的锚点：特写时略偏上，给底部的详情面板让位 */
const anchorOf = (v: Viewport) => ({ x: v.w / 2, y: v.h * 0.4 })

type Props = {
  /** 幕布开始收起时调用：父组件在这里放开首屏动画、记下已入场 */
  onLift: () => void
  /** 幕布完全收起后调用：父组件在这里卸载本组件 */
  onDone: () => void
}

function Gate({ onLift, onDone }: Props) {
  // 只算一次的数据：历史区块、访客块输入、网络版面
  const [history] = useState(buildHistory)
  const [visitor] = useState(visitorInput)
  const [net] = useState(() => buildNetwork())
  const visitorHead = header(visitor, history[history.length - 1].hash)
  const last = history.length // 访客块的序号

  /** 以低难度一口气挖完访客块，返回最终状态（快进和减弱动效共用） */
  const mineFast = useCallback((): MineState => {
    const t0 = performance.now()
    const { nonce, hash } = mineSync(visitorHead, FAST_BITS)
    return { nonce, hash, bits: FAST_BITS, rate: 0, foundMs: performance.now() - t0 }
  }, [visitorHead])

  const [reduced] = useState(prefersReducedMotion)
  const [step, setStep] = useState(reduced ? STEP_READY : 0)
  const [mine, setMine] = useState<MineState | null>(() => (reduced ? mineFast() : null))
  // 是否被快进过：快进时跳过封存闪光和校验光点，所有延迟动画立刻到位
  const [jumped, setJumped] = useState(false)
  const [viewport, setViewport] = useState(readViewport)
  const [cam, setCam] = useState<Cam>(() =>
    reduced ? closeUp(readViewport(), last, 0) : overview(readViewport(), 0, 1.6),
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
  // 拖拽：按下时的指针与镜头位置；moved 用来区分"拖了一下"和"点了一下"
  const dragRef = useRef<{ px: number; py: number; cx: number; cy: number; moved: boolean } | null>(null)
  const suppressClickRef = useRef(false)

  const ready = step >= STEP_READY
  const found = mine?.foundMs != null

  /** 快进到最后一步：还没挖到就以低难度当场挖完 */
  const skipToEnd = useCallback(() => {
    setJumped(true)
    setMine((m) => (m?.foundMs != null ? m : mineFast()))
    focusRef.current = last
    setFocusIdx(last)
    setStep(STEP_READY)
  }, [mineFast, last])

  /** 翻看第 i 个区块：镜头飞过去，详情面板换成它 */
  const focusBlock = useCallback(
    (i: number) => {
      const next = (i + BLOCK_POS.length) % BLOCK_POS.length
      focusRef.current = next
      setFocusIdx(next)
      setCam(closeUp(readViewport(), next, 800))
    },
    [],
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
    onLift()
    window.setTimeout(onDone, LIFT_MS)
  }, [focusIdx, onLift, onDone])

  // 时间线：每一步只排一个定时器，step 变了或组件卸载就清掉
  useEffect(() => {
    if (step >= STEP_READY || step === STEP_MINE) return
    const t = window.setTimeout(() => setStep((s) => s + 1), delayAfter(step))
    return () => window.clearTimeout(t)
  }, [step])

  // 自动运镜：每进入一段，镜头换一个机位；READY 之后只在进入时和窗口变化时对准当前区块
  useEffect(() => {
    if (step >= STEP_READY) {
      setCam(closeUp(viewport, focusRef.current, 600))
      return
    }
    if (jumped || reduced) return
    if (step === STEP_NET) setCam(overview(viewport, 2600))
    else if (step === STEP_MINE) setCam(closeUp(viewport, last, 1100))
    else if (step === STEP_SEALED) setCam(overview(viewport, 1000))
    else if (step === STEP_SETTLE) setCam(closeUp(viewport, last, 1000))
  }, [step, viewport, jumped, reduced, last])

  // 窗口尺寸变化：记下新尺寸，运镜按新尺寸重新取景
  useEffect(() => {
    const onResize = () => setViewport(readViewport())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // 挖矿：每帧在预算时间内尽量多算几次哈希，然后把最新一次的结果交给界面
  useEffect(() => {
    if (step !== STEP_MINE) return

    // 先花 30ms 测一下这台设备的算力，据此定难度
    let nonce = 0
    const calStart = performance.now()
    while (performance.now() - calStart < 30) {
      sha256(visitorHead + nonce)
      nonce++
    }
    const rate = Math.round(nonce / ((performance.now() - calStart) / 1000))
    let bits = pickBits(rate, MINE_SECONDS)
    let lastRetarget = 0
    const start = performance.now()
    let raf = 0

    const tick = () => {
      const t0 = performance.now()
      let words = sha256(visitorHead + nonce)
      while (!meetsTarget(words, bits) && performance.now() - t0 < FRAME_BUDGET_MS) {
        nonce++
        words = sha256(visitorHead + nonce)
      }

      const elapsed = performance.now() - start
      if (meetsTarget(words, bits)) {
        setMine({ nonce, hash: toHex(words), bits, rate, foundMs: elapsed })
        setStep(STEP_SEALED)
        return
      }

      // 久挖不出：像真实区块链的难度调整一样，把目标放宽
      if (elapsed > RETARGET_AFTER_MS && elapsed - lastRetarget > RETARGET_EVERY_MS) {
        bits = Math.max(FAST_BITS, bits - 2)
        lastRetarget = elapsed
      }

      setMine({ nonce, hash: toHex(words), bits, rate, foundMs: null })
      nonce++
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [step, visitorHead])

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

  /** 拖拽平移：按下记起点，移动超过 4px 才算拖，松开后吞掉随之而来的 click */
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!ready || (e.target as HTMLElement).closest('.gate__hud, .gate__skip')) return
    // 新的一次按下：上一次拖拽留下的"吞掉 click"标记作废
    suppressClickRef.current = false
    dragRef.current = { px: e.clientX, py: e.clientY, cx: cam.x, cy: cam.y, moved: false }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d) return
    const dx = e.clientX - d.px
    const dy = e.clientY - d.py
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    if (!d.moved) {
      d.moved = true
      setDragging(true)
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    setCam((c) => ({ ...c, x: d.cx - dx / c.s, y: d.cy - dy / c.s, ms: 0 }))
  }

  const onPointerUp = () => {
    if (dragRef.current?.moved) suppressClickRef.current = true
    dragRef.current = null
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
  const verifying = step === STEP_SEALED && !jumped

  const visitorBlock: Block | null = mine
    ? { ...visitor, prev: history[history.length - 1].hash, nonce: mine.nonce, hash: mine.hash }
    : null
  const blocks: (Block | null)[] = [...history, visitorBlock]
  const focused = found ? blocks[focusIdx] : null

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
    found ? 'gate--sealed' : '',
    verifying ? 'gate--verifying' : '',
  ].join(' ')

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
              viewBox={`${-WORLD.w - 400} ${-WORLD.h - 400} ${WORLD.w * 2 + 800} ${WORLD.h * 2 + 800}`}
              style={{
                left: -WORLD.w - 400,
                top: -WORLD.h - 400,
                width: WORLD.w * 2 + 800,
                height: WORLD.h * 2 + 800,
              }}
              aria-hidden="true"
            >
              {net.edges
                .filter((e) => !e.late || mining)
                .map((e, i) => (
                  <g key={i}>
                    <line
                      className="net__edge"
                      x1={e.a.x}
                      y1={e.a.y}
                      x2={e.b.x}
                      y2={e.b.y}
                      pathLength={1}
                      style={{ animationDelay: `${e.delay}s` }}
                    />
                    {e.gossip && (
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
                  </g>
                ))}

              {/* 区块之间的 prev 链：比网络连线更亮，下一块落位时描出 */}
              {BLOCK_POS.slice(1).map((p, i) => {
                const from = BLOCK_POS[i]
                const isLast = i + 1 === last
                if (isLast && !mining) return null
                return (
                  <g key={`link-${i}`}>
                    <line
                      className="net__link"
                      x1={from.x}
                      y1={from.y}
                      x2={p.x}
                      y2={p.y}
                      pathLength={1}
                      style={{ animationDelay: `${isLast ? 0.4 : blockDelay(i + 1) + 0.35}s` }}
                    />
                    {verifying && (
                      <line
                        className="net__verify"
                        x1={from.x}
                        y1={from.y}
                        x2={p.x}
                        y2={p.y}
                        pathLength={1}
                        style={{ animationDelay: `${0.5 + i * 0.28}s` }}
                      />
                    )}
                  </g>
                )
              })}

              {net.peers.map((p, i) => (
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

          {netOn &&
            blocks.map((b, i) => {
              if (i === last && !mining) return null
              const pos = BLOCK_POS[i]
              const from = BLOCK_FROM[i]
              const style = {
                left: pos.x,
                top: pos.y,
                '--dx': `${from.x * 1100}px`,
                '--dy': `${from.y * 800}px`,
                animationDelay: `${i === last ? 0 : blockDelay(i)}s`,
              } as CSSProperties
              return (
                <button
                  key={i}
                  ref={(el) => {
                    blockRefs.current[i] = el
                  }}
                  type="button"
                  className={[
                    'block',
                    i === last ? 'block--live' : '',
                    ready && i === focusIdx ? 'block--focus' : '',
                  ].join(' ')}
                  style={style}
                  tabIndex={-1}
                  aria-label={b ? `区块 #${b.index} ${b.title}` : '区块 #4 挖矿中'}
                  onClick={() => onBlockClick(i)}
                >
                  <span className="block__top">
                    <span>#{i}</span>
                    <span>{b?.date ?? visitor.date}</span>
                  </span>
                  <span className="block__title">{breakable(b?.title ?? visitor.title)}</span>
                  <span className="block__meta">
                    <span>
                      <em>prev</em> <Hash value={b?.prev ?? history[last - 1].hash} short />
                    </span>
                    <span>
                      <em>hash</em> {b ? <Hash value={b.hash} short /> : '…'}
                    </span>
                    <span>
                      <em>nonce</em> {b ? b.nonce.toLocaleString('en-US') : '…'}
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
            连接 {net.peers.length} 个节点，同步 {history.length} 个区块
          </p>
        </div>

        {/* ---------- 屏幕图层：底部面板（挖矿读数 / 区块详情 / 翻看与进入） ---------- */}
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
                <div>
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
              </dl>
            </div>
          ) : (
            <div className="inspect" aria-hidden="true">
              <div className="inspect__main">
                <p className="inspect__label">mining #{last}，nonce</p>
                <p className="inspect__nonce">{(mine?.nonce ?? 0).toLocaleString('en-US')}</p>
              </div>
              <div className="inspect__meta">
                <p className="inspect__hash">{mine ? mine.hash : '0'.repeat(64)}</p>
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
              <span className="gate__hint-touch">拖动平移，点区块查看</span>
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
