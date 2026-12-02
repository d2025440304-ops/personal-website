import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import rooftopSky from '../assets/rooftop-sky.webp'
import voidDoves from '../assets/void-doves.webp'
import { LIFE_GATE_FRAMES } from '../data/life'
import { getTileSliceStyle, prefersReducedMotion, TILE_STRIP_COUNT } from './motion'
import './ThemeGate.css'

type Props = {
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

const LIFT_MS = 1100
const ENTRANCE_MS = 1200
// 全屏图板仅使用高分辨率楼顶图与黑场白鸽图（330×332 的现场图留作中小型卡片，避免满屏拉糊）
const FRAME_PLATES: { image: string; pos: string }[] = [
  { image: rooftopSky, pos: '50% 34%' },
  { image: voidDoves, pos: '50% 48%' },
  { image: rooftopSky, pos: '62% 66%' },
  { image: voidDoves, pos: '44% 56%' },
]

function LifeGate({ onLift, onDone, onBackToPortal }: Props) {
  const [selected, setSelected] = useState(0)
  const [ready, setReady] = useState(false)
  const [lifting, setLifting] = useState(false)
  const [frameChanged, setFrameChanged] = useState(false)
  const enterRef = useRef<HTMLButtonElement>(null)
  const selectedRef = useRef(0)
  const liftingRef = useRef(false)

  const selectFrame = useCallback((index: number) => {
    const next = (index + LIFE_GATE_FRAMES.length) % LIFE_GATE_FRAMES.length
    selectedRef.current = next
    setFrameChanged(true)
    setSelected(next)
  }, [])

  const triggerLift = useCallback(() => {
    if (liftingRef.current) return
    liftingRef.current = true
    setLifting(true)
    onLift()
    window.setTimeout(onDone, LIFT_MS)
  }, [onDone, onLift])

  useEffect(() => {
    const timer = window.setTimeout(
      () => setReady(true),
      prefersReducedMotion() ? 0 : ENTRANCE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (ready) enterRef.current?.focus({ preventScroll: true })
  }, [ready])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && ready) {
        event.preventDefault()
        triggerLift()
      } else if (event.key === 'ArrowLeft' && ready) {
        event.preventDefault()
        selectFrame(selectedRef.current - 1)
      } else if (event.key === 'ArrowRight' && ready) {
        event.preventDefault()
        selectFrame(selectedRef.current + 1)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, selectFrame, triggerLift])

  const activeFrame = LIFE_GATE_FRAMES[selected]
  const plate = FRAME_PLATES[selected % FRAME_PLATES.length]
  const suppliedImage = 'image' in activeFrame && typeof activeFrame.image === 'string'
    ? activeFrame.image
    : undefined
  const image = suppliedImage ?? plate.image

  return (
    <div
      className={`tgate tgate--life${frameChanged ? ' tgate--life-frame-change' : ''}${lifting ? ' tgate--lifting' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="生活开场：暗室胶片曝光"
    >
      <div className="tgate__stage">
        <div className="tgate__life-plate" aria-hidden="true">
          {Array.from({ length: TILE_STRIP_COUNT }, (_, index) => {
            const tileStyle = getTileSliceStyle(index, TILE_STRIP_COUNT, image)
            return (
              <span
                key={`${selected}-${index}`}
                className="tgate__life-tile"
                style={{
                  ...tileStyle,
                  backgroundPosition: plate.pos,
                  '--tile-index': index,
                  '--tile-left': `${(index / TILE_STRIP_COUNT) * 100}%`,
                  '--tile-right': `${((TILE_STRIP_COUNT - index - 1) / TILE_STRIP_COUNT) * 100}%`,
                } as CSSProperties}
              />
            )
          })}
        </div>
        <div className="tgate__scrim" aria-hidden="true" />
        <div className="tgate__viewfinder" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>

        <header className="tgate__meta">
          <p className="tgate__line">
            <span className="tgate__badge">01 / LIFE</span>
            <span>一卷日常 · {activeFrame.date}</span>
          </p>
        </header>

        <div className="tgate__top-actions">
          <button type="button" className="tgate__top-btn" onClick={onBackToPortal}>
            切换入口
          </button>
          <button type="button" className="tgate__top-btn" onClick={triggerLift}>
            直接进入
          </button>
        </div>

        <section className="tgate__hud tgate__life-hud" aria-live="polite">
          <div className="tgate__summary">
            <div>
              <p className="tgate__eyebrow">
                {activeFrame.frameNo} · {activeFrame.place}
              </p>
              <h1 className="tgate__title">{activeFrame.title}</h1>
            </div>
            <p className="tgate__detail">{activeFrame.exposure}</p>
          </div>

          <div className={`tgate__bar${ready ? ' tgate__bar--ready' : ''}`}>
            <nav className="tgate__chips" aria-label="切换底片帧">
              {LIFE_GATE_FRAMES.map((frame, index) => (
                <button
                  key={frame.frameNo}
                  type="button"
                  className="tgate__chip"
                  aria-label={`${String(index + 1).padStart(2, '0')} ${frame.place}`}
                  aria-current={selected === index ? 'true' : undefined}
                  onClick={() => selectFrame(index)}
                >
                  {String(index + 1).padStart(2, '0')}
                </button>
              ))}
            </nav>
            <p className="tgate__hint" aria-hidden="true">← → 切换画面</p>
            <button ref={enterRef} type="button" className="tgate__enter" onClick={triggerLift}>
              进入生活
            </button>
          </div>
        </section>
      </div>

      <div className="tgate__exit-curtain tgate__exit-curtain--top" aria-hidden="true" />
      <div className="tgate__exit-curtain tgate__exit-curtain--bottom" aria-hidden="true" />
    </div>
  )
}

export default LifeGate
