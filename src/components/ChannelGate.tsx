import { useCallback, useEffect, useRef, useState } from 'react'
import { isEditableTarget, isEscapeKey, shouldIgnoreGlobalKey } from './gate-keys'
import './ThemeGate.css'

export type ChannelGateSlide = {
  id: string
  label: string
  eyebrow: string
  title: string
  detail: string
}

type Props = {
  dialogLabel: string
  entryLabel: string
  channelLabel: string
  channelIndex: string
  chipsLabel: string
  slides: ChannelGateSlide[]
  image: string
  imageAlt: string
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

const READY_MS = 850
const LIFT_MS = 1100

function ChannelGate({
  dialogLabel,
  entryLabel,
  channelLabel,
  channelIndex,
  chipsLabel,
  slides,
  image,
  imageAlt,
  onLift,
  onDone,
  onBackToPortal,
}: Props) {
  const [selected, setSelected] = useState(0)
  const [ready, setReady] = useState(false)
  const [lifting, setLifting] = useState(false)
  const enterRef = useRef<HTMLButtonElement>(null)
  const liftingRef = useRef(false)
  const liftTimerRef = useRef<number | null>(null)
  const activeSlide = slides[selected]

  useEffect(() => {
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : READY_MS
    const timer = window.setTimeout(() => setReady(true), duration)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (ready) enterRef.current?.focus({ preventScroll: true })
  }, [ready])

  useEffect(() => {
    return () => {
      if (liftTimerRef.current !== null) {
        window.clearTimeout(liftTimerRef.current)
        liftTimerRef.current = null
      }
    }
  }, [])

  const selectSlide = useCallback((index: number) => {
    if (liftingRef.current) return
    setSelected((index + slides.length) % slides.length)
  }, [slides.length])

  const triggerLift = useCallback(() => {
    if (liftingRef.current) return
    liftingRef.current = true
    setLifting(true)
    onLift()
    liftTimerRef.current = window.setTimeout(() => {
      liftTimerRef.current = null
      onDone()
    }, LIFT_MS)
  }, [onLift, onDone])

  const backToPortal = useCallback(() => {
    if (liftingRef.current) return
    onBackToPortal()
  }, [onBackToPortal])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (liftingRef.current || isEditableTarget(event.target)) return

      if (isEscapeKey(event)) {
        event.preventDefault()
        backToPortal()
        return
      }

      if (shouldIgnoreGlobalKey(event) || !ready) return

      if (event.key === 'Enter') {
        if (
          event.target instanceof Element &&
          event.target.closest('.tgate__chip, .tgate__enter, .tgate__top-btn')
        ) return
        event.preventDefault()
        triggerLift()
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        selectSlide(selected - 1)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        selectSlide(selected + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, selected, selectSlide, triggerLift, backToPortal])

  return (
    <div
      className={`tgate ${lifting ? 'tgate--lifting' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={dialogLabel}
    >
      <div className="channel-gate__stage">
        <figure className="channel-gate__media">
          <img className="channel-gate__image" src={image} alt={imageAlt} />
          <span className="channel-gate__media-index" aria-hidden="true">
            {channelIndex} / 04
          </span>
        </figure>

        <div className="channel-gate__copy">
          <div className="channel-gate__meta">
            <span>{channelIndex} · {channelLabel}</span>
            <span>{activeSlide.eyebrow}</span>
          </div>

          <div className="channel-gate__story" aria-live="polite">
            <h1 className="channel-gate__title">{activeSlide.title}</h1>
            <p className="channel-gate__detail">{activeSlide.detail}</p>
          </div>

          <div className={`tgate__bar ${ready ? 'tgate__bar--ready' : ''}`}>
            <nav className="tgate__chips" aria-label={chipsLabel}>
              {slides.map((slide, index) => (
                <button
                  key={slide.id}
                  type="button"
                  className="tgate__chip"
                  aria-label={slide.label}
                  aria-current={selected === index ? 'true' : undefined}
                  onClick={() => selectSlide(index)}
                >
                  {slide.label}
                </button>
              ))}
            </nav>

            <button
              ref={enterRef}
              type="button"
              className="btn tgate__enter"
              onClick={triggerLift}
            >
              {entryLabel}
            </button>
          </div>
        </div>
      </div>

      <div className="tgate__top-actions">
        <button type="button" className="tgate__top-btn" onClick={backToPortal}>
          切换入口
        </button>
        <button type="button" className="tgate__top-btn" onClick={triggerLift}>
          直接进入
        </button>
      </div>
    </div>
  )
}

export default ChannelGate
