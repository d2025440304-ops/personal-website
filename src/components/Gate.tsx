import { useCallback, useEffect, useRef, useState } from 'react'
import './Gate.css'

/**
 * 入场终端（仪式感）
 * 盖在主页上方的全屏墨色层：自动打出一条 ssh 命令、吐出两行输出、显示欢迎语，
 * 最后停住等访客按 Enter（或点按钮）确认，然后整块幕布向上收起，露出主页。
 *
 * 它不是安全门禁，只是开场。任何时候按任意键或点击屏幕都会快进到最后一步，
 * 右上角"直接进入"可以立刻离开；系统开启"减弱动效"时跳过打字，直接停在最后一步。
 */

const COMMAND = 'ssh guest@dbexy.me'

const OUTPUT = ['Connecting to dbexy.me ...', '已连接：3 个项目，11 个公开仓库。']

// step 的含义：0..COMMAND.length 是命令打到第几个字，之后每 +1 多显示一段
const TYPED_END = COMMAND.length
const STEP_WELCOME = TYPED_END + OUTPUT.length + 1
const STEP_READY = STEP_WELCOME + 1

// 幕布上卷的时长，和 Gate.css 里 .gate--lifting 的过渡保持一致
const LIFT_MS = 900

/** 返回从当前 step 推进到下一步要等多久（毫秒） */
function delayAfter(step: number): number {
  if (step === 0) return 400 // 开场先停半拍
  if (step < TYPED_END) return 35 + Math.random() * 35 // 打字节奏略有起伏，像人在敲
  if (step === TYPED_END) return 300 // 敲完命令后的"回车"
  if (step < STEP_WELCOME) return 340
  return 400
}

type Props = {
  /** 幕布开始上卷时调用：父组件在这里放开首屏动画、记下已入场 */
  onLift: () => void
  /** 幕布完全收起后调用：父组件在这里卸载本组件 */
  onDone: () => void
}

function Gate({ onLift, onDone }: Props) {
  const [step, setStep] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? STEP_READY : 0,
  )
  const [lifting, setLifting] = useState(false)
  // 用 ref 防重入：按钮的原生回车和全局 keydown 可能在同一次按键里各触发一次
  const liftingRef = useRef(false)
  const enterRef = useRef<HTMLButtonElement>(null)

  const ready = step >= STEP_READY

  /** 开始离场：通知父组件，等过渡结束再通知卸载 */
  const lift = useCallback(() => {
    if (liftingRef.current) return
    liftingRef.current = true
    setLifting(true)
    onLift()
    window.setTimeout(onDone, LIFT_MS)
  }, [onLift, onDone])

  // 时间线：每一步只排一个定时器，step 变了或组件卸载就清掉
  useEffect(() => {
    if (step >= STEP_READY) return
    const t = window.setTimeout(() => setStep((s) => s + 1), delayAfter(step))
    return () => window.clearTimeout(t)
  }, [step])

  // 停在最后一步时把焦点交给"进入"按钮，键盘用户直接回车即可
  useEffect(() => {
    if (ready) enterRef.current?.focus()
  }, [ready])

  // 全局按键：动画没播完时任意键快进；播完后 Enter 确认进入
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!ready) {
        setStep(STEP_READY)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        lift()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, lift])

  // 终端在场时锁住底下主页的滚动
  useEffect(() => {
    const root = document.documentElement
    const prev = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = prev
    }
  }, [])

  const typed = COMMAND.slice(0, Math.min(step, TYPED_END))
  const shownLines = Math.max(0, Math.min(step - TYPED_END, OUTPUT.length))

  return (
    <div
      className={`gate ${lifting ? 'gate--lifting' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="入场终端"
      onClick={() => !ready && setStep(STEP_READY)}
    >
      <button className="gate__skip" type="button" onClick={lift}>
        直接进入
      </button>

      <div className="container gate__screen">
        <p className="gate__line gate__line--cmd">
          <span className="gate__prompt" aria-hidden="true">
            ~ %
          </span>{' '}
          {typed}
          {step < TYPED_END && <span className="gate__caret" aria-hidden="true" />}
        </p>

        {OUTPUT.slice(0, shownLines).map((line) => (
          <p className="gate__line gate__line--out" key={line}>
            {line}
          </p>
        ))}

        {step >= STEP_WELCOME && <p className="gate__welcome">欢迎。</p>}

        {ready && (
          <div className="gate__ready">
            <button ref={enterRef} className="btn gate__enter" type="button" onClick={lift}>
              进入主页
            </button>
            <span className="gate__hint" aria-hidden="true">
              或按 Enter
              <span className="gate__caret gate__caret--idle" />
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export default Gate
