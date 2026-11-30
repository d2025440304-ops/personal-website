import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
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
import './Gate.css'

/**
 * 开场：作品哈希链
 *   1. 左上角打出 ssh 命令
 *   2. 链上前四块（我的四个仓库，按首次提交日期）依次落位，镜头跟着链尾走
 *   3. 第五块是访客自己：现场挖矿，nonce 飞速跳动，直到 SHA-256 的前 N 位全为 0
 *   4. 找到后区块封存，一道光脉冲从创世块流到访客块（全链校验），出现欢迎语
 *   5. 按 Enter 确认，幕布沿链的水平线上下裂开，露出主页
 *
 * 哈希和挖矿都是真实计算（sha256.ts），难度按访客设备的实测算力调到约 2 秒出块；
 * 久挖不出会像真实区块链一样下调难度。
 * 任何时候按任意键或点击屏幕都会快进（以低难度一次挖完），右上角"直接进入"可以立刻离开；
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
const STEP_BLOCKS = TYPED_END + 1 // 从这一步起，每 +1 多落一块历史区块（共 4 块）
const STEP_MINE = STEP_BLOCKS + 4 // 访客区块出现并开始挖矿（由挖矿循环推进到下一步）
const STEP_SEALED = STEP_MINE + 1 // 封存 + 全链校验脉冲
const STEP_WELCOME = STEP_SEALED + 1
const STEP_READY = STEP_WELCOME + 1

// 离场总时长，和 Gate.css 里幕布的过渡（延迟 + 时长）保持一致
const LIFT_MS = 1100

/** 返回从当前 step 推进到下一步要等多久（毫秒）；挖矿阶段不走这里 */
function delayAfter(step: number): number {
  if (step === 0) return 400 // 开场先停半拍
  if (step < TYPED_END) return 30 + Math.random() * 30 // 打字节奏略有起伏，像人在敲
  if (step === TYPED_END) return 320 // 敲完命令后的"回车"
  if (step < STEP_MINE) return 300 // 历史区块一块接一块落位
  if (step === STEP_SEALED) return 1300 // 等校验脉冲走完全链
  return 500
}

/** 某一段该不该露出来：没到时用 visibility 隐藏（仍占位，也不会被 Tab 聚焦到） */
const reveal = (shown: boolean) => (shown ? 'gate__in' : 'gate__wait')

/** 系统是否开启了"减弱动效" */
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 把哈希的前导 0 单独包起来高亮；short 为 true 时中间省略 */
function Hash({ value, short = false }: { value: string; short?: boolean }) {
  const zeros = value.match(/^0*/)?.[0].length ?? 0
  const rest = value.slice(zeros)
  const tail = short ? `${rest.slice(0, 8)}…${rest.slice(-4)}` : rest
  return (
    <>
      <span className="hash__zeros">{value.slice(0, zeros)}</span>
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

/** 一张区块卡片 */
function BlockCard({ block, live }: { block: Block; live?: boolean }) {
  return (
    <div
      className={`block ${live ? 'block--live' : ''}`}
      style={{ '--i': block.index } as CSSProperties}
    >
      <div className="block__top">
        <span>#{block.index}</span>
        <span>{block.date}</span>
      </div>
      <p className="block__title">{block.title}</p>
      <dl className="block__meta">
        <div>
          <dt>prev</dt>
          <dd>
            <Hash value={block.prev} short />
          </dd>
        </div>
        <div>
          <dt>hash</dt>
          <dd>
            <Hash value={block.hash} short />
          </dd>
        </div>
        <div>
          <dt>nonce</dt>
          <dd>{block.nonce.toLocaleString('en-US')}</dd>
        </div>
      </dl>
    </div>
  )
}

type Props = {
  /** 幕布开始收起时调用：父组件在这里放开首屏动画、记下已入场 */
  onLift: () => void
  /** 幕布完全收起后调用：父组件在这里卸载本组件 */
  onDone: () => void
}

function Gate({ onLift, onDone }: Props) {
  // 前四块和访客块的输入只算一次
  const [history] = useState(buildHistory)
  const [visitor] = useState(visitorInput)
  const visitorHead = header(visitor, history[history.length - 1].hash)

  /** 以低难度一口气挖完访客块，返回最终状态（快进和减弱动效共用） */
  const mineFast = useCallback((): MineState => {
    const t0 = performance.now()
    const { nonce, hash } = mineSync(visitorHead, FAST_BITS)
    return { nonce, hash, bits: FAST_BITS, rate: 0, foundMs: performance.now() - t0 }
  }, [visitorHead])

  const [step, setStep] = useState(() => (prefersReducedMotion() ? STEP_READY : 0))
  const [mine, setMine] = useState<MineState | null>(() => (prefersReducedMotion() ? mineFast() : null))
  // 是否被快进过：快进时跳过封存的闪光和校验脉冲
  const [jumped, setJumped] = useState(false)
  const [lifting, setLifting] = useState(false)
  // 幕布裂开的位置（px），离场时按链的实际位置量出来
  const [seam, setSeam] = useState<number | null>(null)

  // 用 ref 防重入：按钮的原生回车和全局 keydown 可能在同一次按键里各触发一次
  const liftingRef = useRef(false)
  const enterRef = useRef<HTMLButtonElement>(null)
  const rowRef = useRef<HTMLDivElement>(null)

  const ready = step >= STEP_READY
  const found = mine?.foundMs != null

  /** 快进到最后一步：还没挖到就以低难度当场挖完 */
  const skipToEnd = useCallback(() => {
    setJumped(true)
    setMine((m) => (m?.foundMs != null ? m : mineFast()))
    setStep(STEP_READY)
  }, [mineFast])

  /** 开始离场：量出裂缝位置，通知父组件，等过渡结束再通知卸载 */
  const lift = useCallback(() => {
    if (liftingRef.current) return
    liftingRef.current = true
    const r = rowRef.current?.getBoundingClientRect()
    setSeam(r ? r.top + r.height / 2 : window.innerHeight / 2)
    setLifting(true)
    onLift()
    window.setTimeout(onDone, LIFT_MS)
  }, [onLift, onDone])

  // 时间线：打字和过场每一步只排一个定时器，step 变了或组件卸载就清掉
  useEffect(() => {
    if (step >= STEP_READY || step === STEP_MINE) return
    const t = window.setTimeout(() => setStep((s) => s + 1), delayAfter(step))
    return () => window.clearTimeout(t)
  }, [step])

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

  // 全局按键：动画没播完时任意键快进；播完后 Enter 确认进入
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!ready) {
        skipToEnd()
      } else if (e.key === 'Enter') {
        e.preventDefault()
        lift()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, lift, skipToEnd])

  // 开场在场时锁住底下主页的滚动
  useEffect(() => {
    const root = document.documentElement
    const prev = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = prev
    }
  }, [])

  const typed = COMMAND.slice(0, Math.min(step, TYPED_END))
  const shownHistory = Math.max(0, Math.min(history.length, step - STEP_BLOCKS + 1))
  const mining = step >= STEP_MINE
  // 镜头对准的区块：挖矿开始后对准访客块，之前对准最新落位的那块
  const focus = mining ? history.length : Math.max(0, shownHistory - 1)

  const visitorBlock: Block | null = mine
    ? { ...visitor, prev: history[history.length - 1].hash, nonce: mine.nonce, hash: mine.hash }
    : null

  const chainClass = ['chain', found && !jumped ? 'chain--verified' : '', found ? 'chain--sealed' : '']
    .join(' ')

  return (
    <div
      className={`gate ${lifting ? 'gate--lifting' : ''}`}
      style={seam === null ? undefined : ({ '--seam': `${seam}px` } as CSSProperties)}
      role="dialog"
      aria-modal="true"
      aria-label="入场动画"
      onClick={() => !ready && skipToEnd()}
    >
      {/* 幕布的上下两半和中间那道裂缝 */}
      <div className="gate__half gate__half--top" aria-hidden="true" />
      <div className="gate__half gate__half--bottom" aria-hidden="true" />
      <div className="gate__seam" aria-hidden="true" />

      <div className="gate__stage">
        <div className="container gate__meta">
          <p className="gate__line">
            <span className="gate__prompt" aria-hidden="true">
              ~ %
            </span>{' '}
            {typed}
            {step < TYPED_END && <span className="gate__caret" aria-hidden="true" />}
          </p>
          <p className={`gate__line gate__line--soft ${reveal(step >= STEP_BLOCKS)}`}>
            同步链：{history.length} 个仓库，按首次提交日期出块
          </p>
        </div>

        <div className={chainClass} aria-hidden="true">
          <div className="chain__row" ref={rowRef} style={{ '--focus': focus } as CSSProperties}>
            {history.slice(0, shownHistory).map((b) => (
              <BlockCard block={b} key={b.index} />
            ))}
            {mining && visitorBlock && <BlockCard block={visitorBlock} live />}
            {mining && !visitorBlock && <div className="block block--live block--empty" />}
          </div>
        </div>

        <div className={`container mine ${reveal(mining)}`} aria-hidden="true">
          <div className="mine__nonce-col">
            <p className="mine__label">nonce</p>
            <p className={`mine__nonce ${found ? 'is-found' : ''}`}>
              {(mine?.nonce ?? 0).toLocaleString('en-US')}
            </p>
          </div>
          <div className="mine__hash-col">
            <p className="mine__label">sha256(block #{visitor.index})</p>
            <p className={`mine__hash ${found ? 'is-found' : ''}`}>
              {mine ? <Hash value={mine.hash} /> : '0'.repeat(64)}
            </p>
            <p className="mine__stats">
              {mine && found
                ? `found in ${(mine.foundMs! / 1000).toFixed(2)} s, difficulty ${mine.bits} bits`
                : mine
                  ? `target < ${targetPrefix(mine.bits)}…   ${mine.rate.toLocaleString('en-US')} H/s`
                  : 'calibrating…'}
            </p>
          </div>
        </div>

        <div className="container gate__end">
          <p className={`gate__welcome ${reveal(step >= STEP_WELCOME)}`}>区块 #{visitor.index} 已上链。欢迎你，访客。</p>
          <div className={`gate__ready ${reveal(ready)}`}>
            <button ref={enterRef} className="btn gate__enter" type="button" onClick={lift}>
              进入主页
            </button>
            <span className="gate__hint" aria-hidden="true">
              或按 Enter
              <span className="gate__caret gate__caret--idle" />
            </span>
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
