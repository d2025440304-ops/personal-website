import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import RaceCanvas from './RaceCanvas'
import { LANES, RACE_END, WIN_AT, laneAt } from './race'
import './Gate.css'

/**
 * 开场：四路竞速（整屏）
 * 盖在主页上方的全屏深色层，演一遍 QuickTranslate 里 RaceProvider 的真实策略：
 *   1. 左上角打出 ssh 命令，调用 translate(text: "Welcome")
 *   2. 四条赛道平分整屏，四颗彗星同时出发；两个 Google 端点失败、炸成红色火花，
 *      ldfy 撞线（闪光 + 轻震），仍在路上的 mymemory 被取消
 *   3. 输掉的赛道收拢消失，胜者赛道展开，"欢迎。"以超大宋体出现，停住等访客按 Enter
 *   4. 确认后，幕布沿胜者赛道裂开，上下两半分别收走，露出主页
 *
 * 剧本和状态计算在 race.ts，彗星和火花由 RaceCanvas 画，这里只管时间线和文字。
 * 任何时候按任意键或点击屏幕都会快进到最后一步，右上角"直接进入"可以立刻离开；
 * 系统开启"减弱动效"时直接停在最后一步。
 */

const COMMAND = 'ssh guest@dbexy.me'
const CALL = 'RaceProvider.translate(text: "Welcome", targetLanguage: "zh")'

// step：0..COMMAND.length 是命令打到第几个字，之后每 +1 进入下一段
const TYPED_END = COMMAND.length
const STEP_CALL = TYPED_END + 1 // 显示调用行，赛道就位
const STEP_RACE = STEP_CALL + 1 // 比赛进行中（由比赛时钟推进到下一步）
const STEP_WELCOME = STEP_RACE + 1 // 输家收拢，胜者展开，出现欢迎语
const STEP_READY = STEP_WELCOME + 1

// 离场总时长，和 Gate.css 里幕布的过渡（延迟 + 时长）保持一致
const LIFT_MS = 1100

/** 返回从当前 step 推进到下一步要等多久（毫秒）；比赛阶段不走这里 */
function delayAfter(step: number): number {
  if (step === 0) return 400 // 开场先停半拍
  if (step < TYPED_END) return 30 + Math.random() * 30 // 打字节奏略有起伏，像人在敲
  if (step === TYPED_END) return 280 // 敲完命令后的"回车"
  if (step === STEP_CALL) return 520 // 赛道就位，准备发令
  return 520 // 欢迎语出现后，稍等再给出"进入"
}

/** 某一段该不该露出来：没到时用 visibility 隐藏（仍占位，也不会被 Tab 聚焦到） */
const reveal = (shown: boolean) => (shown ? 'gate__in' : 'gate__wait')

/** 系统是否开启了"减弱动效" */
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Props = {
  /** 幕布开始收起时调用：父组件在这里放开首屏动画、记下已入场 */
  onLift: () => void
  /** 幕布完全收起后调用：父组件在这里卸载本组件 */
  onDone: () => void
}

function Gate({ onLift, onDone }: Props) {
  const [step, setStep] = useState(() => (prefersReducedMotion() ? STEP_READY : 0))
  const [clock, setClock] = useState(() => (prefersReducedMotion() ? RACE_END : 0))
  // 是否被快进过：快进时直接给结果，不震屏
  const [jumped, setJumped] = useState(false)
  const [lifting, setLifting] = useState(false)
  // 幕布裂开的位置（px），离场时按胜者赛道的实际位置量出来
  const [seam, setSeam] = useState<number | null>(null)

  // 比赛时钟同时存一份 ref，给 Canvas 的绘制循环读，避免每帧都靠 React 传值
  const clockRef = useRef(clock)
  const trackRefs = useRef<(HTMLDivElement | null)[]>([])
  // 用 ref 防重入：按钮的原生回车和全局 keydown 可能在同一次按键里各触发一次
  const liftingRef = useRef(false)
  const enterRef = useRef<HTMLButtonElement>(null)

  const ready = step >= STEP_READY

  /** 推进比赛时钟：state 给文字层重渲染，ref 给画面层读 */
  const setRaceClock = useCallback((t: number) => {
    clockRef.current = t
    setClock(t)
  }, [])

  /** 快进到最后一步：比赛直接判定结束 */
  const skipToEnd = useCallback(() => {
    setJumped(true)
    setRaceClock(RACE_END)
    setStep(STEP_READY)
  }, [setRaceClock])

  /** 开始离场：量出裂缝位置，通知父组件，等过渡结束再通知卸载 */
  const lift = useCallback(() => {
    if (liftingRef.current) return
    liftingRef.current = true
    const r = trackRefs.current[0]?.getBoundingClientRect()
    setSeam(r ? r.top + r.height / 2 : window.innerHeight / 2)
    setLifting(true)
    onLift()
    window.setTimeout(onDone, LIFT_MS)
  }, [onLift, onDone])

  // 时间线：打字和过场每一步只排一个定时器，step 变了或组件卸载就清掉
  useEffect(() => {
    if (step >= STEP_READY || step === STEP_RACE) return
    const t = window.setTimeout(() => setStep((s) => s + 1), delayAfter(step))
    return () => window.clearTimeout(t)
  }, [step])

  // 比赛时钟：用 requestAnimationFrame 按真实流逝的时间推进，跑完自动进入下一步
  useEffect(() => {
    if (step !== STEP_RACE) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = now - start
      if (t >= RACE_END) {
        setRaceClock(RACE_END)
        setStep(STEP_WELCOME)
        return
      }
      setRaceClock(t)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [step, setRaceClock])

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
  const won = clock >= WIN_AT
  const collapsed = step >= STEP_WELCOME

  const stageClass = ['gate__stage', won && !jumped ? 'gate__stage--hit' : ''].join(' ')
  const raceClass = ['race', reveal(step >= STEP_CALL), collapsed ? 'race--collapsed' : ''].join(' ')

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

      <div className={stageClass}>
        <RaceCanvas clockRef={clockRef} trackRefs={trackRefs} />

        <div className="container gate__meta">
          <p className="gate__line">
            <span className="gate__prompt" aria-hidden="true">
              ~ %
            </span>{' '}
            {typed}
            {step < TYPED_END && <span className="gate__caret" aria-hidden="true" />}
          </p>
          <p className={`gate__line gate__line--soft ${reveal(step >= STEP_CALL)}`}>{CALL}</p>
        </div>

        <div className={raceClass}>
          {LANES.map((lane, i) => {
            const s = laneAt(lane, i, clock)
            return (
              <div className={`race__lane race__lane--${s.status}`} key={lane.name}>
                <div className="container race__head" aria-hidden="true">
                  <span className="race__name">{lane.name}</span>
                  <span className="race__status">{s.label}</span>
                </div>
                <div
                  className="race__track"
                  ref={(el) => {
                    trackRefs.current[i] = el
                  }}
                />
                {i === 0 && collapsed && (
                  <div className="container race__result">
                    <p className="gate__welcome gate__in">欢迎。</p>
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
                )}
              </div>
            )
          })}
        </div>
      </div>

      <button className="gate__skip" type="button" onClick={lift}>
        直接进入
      </button>
    </div>
  )
}

export default Gate
