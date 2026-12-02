import { useCallback, useEffect, useRef, useState } from 'react'
import voidDoves from '../assets/void-doves.webp'
import { THOUGHTS_FRAGMENTS } from '../data/thoughts'
import { clamp, prefersReducedMotion, stepSpring, type SpringState } from './motion'
import './ThemeGate.css'

type Props = {
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

const LIFT_MS = 1100
const ENTRANCE_MS = 1200
const GATE_QUOTES = THOUGHTS_FRAGMENTS.slice(0, 4)

function ThoughtsGate({ onLift, onDone, onBackToPortal }: Props) {
  const [quoteIndex, setQuoteIndex] = useState(0)
  const [ready, setReady] = useState(false)
  const [lifting, setLifting] = useState(false)
  const enterRef = useRef<HTMLButtonElement>(null)
  const selectedRef = useRef(0)
  const liftingRef = useRef(false)
  const doveRef = useRef<HTMLImageElement>(null)
  const springRef = useRef<{ x: SpringState; y: SpringState }>({
    x: { value: 0, velocity: 0 },
    y: { value: 0, velocity: 0 },
  })

  const selectQuote = useCallback((index: number) => {
    const next = (index + GATE_QUOTES.length) % GATE_QUOTES.length
    selectedRef.current = next
    setQuoteIndex(next)
  }, [])

  const triggerLift = useCallback(() => {
    if (liftingRef.current) return
    liftingRef.current = true
    setLifting(true)
    onLift()
    window.setTimeout(onDone, LIFT_MS)
  }, [onDone, onLift])

  useEffect(() => {
    const reduced = prefersReducedMotion()
    const timer = window.setTimeout(() => setReady(true), reduced ? 0 : ENTRANCE_MS)
    if (reduced) return () => window.clearTimeout(timer)

    let raf = 0
    let previousTime = 0
    let targetX = 0
    let targetY = 0
    const updateParallax = (now: number) => {
      const dt = previousTime === 0 ? 1 / 60 : (now - previousTime) / 1000
      previousTime = now
      const spring = springRef.current
      stepSpring(spring.x, targetX, 125, 22, dt)
      stepSpring(spring.y, targetY, 125, 22, dt)
      doveRef.current?.style.setProperty('--parallax-x', `${clamp(spring.x.value, -16, 16)}px`)
      doveRef.current?.style.setProperty('--parallax-y', `${clamp(spring.y.value, -16, 16)}px`)
      if (
        Math.abs(targetX - spring.x.value) > 0.02 ||
        Math.abs(targetY - spring.y.value) > 0.02 ||
        Math.abs(spring.x.velocity) > 0.02 ||
        Math.abs(spring.y.velocity) > 0.02
      ) {
        raf = window.requestAnimationFrame(updateParallax)
      } else {
        raf = 0
        previousTime = 0
      }
    }
    const handlePointer = (event: PointerEvent) => {
      targetX = ((event.clientX / window.innerWidth) * 2 - 1) * 16
      targetY = ((event.clientY / window.innerHeight) * 2 - 1) * 16
      if (!raf) raf = window.requestAnimationFrame(updateParallax)
    }

    window.addEventListener('pointermove', handlePointer, { passive: true })
    return () => {
      window.removeEventListener('pointermove', handlePointer)
      if (raf) window.cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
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
        selectQuote(selectedRef.current - 1)
      } else if (event.key === 'ArrowRight' && ready) {
        event.preventDefault()
        selectQuote(selectedRef.current + 1)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, selectQuote, triggerLift])

  const activeQuote = GATE_QUOTES[quoteIndex]

  return (
    <div
      className={`tgate tgate--thoughts${lifting ? ' tgate--lifting' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="感悟开场：光波涟漪凝聚"
    >
      <div className="tgate__thoughts-image" aria-hidden="true">
        <img ref={doveRef} src={voidDoves} alt="" />
      </div>
      <div className="tgate__thoughts-scrim" aria-hidden="true" />

      <header className="tgate__meta">
        <p className="tgate__line">
          <span className="tgate__badge">04 / THOUGHTS</span>
          <span>短札 · {activeQuote.date}</span>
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

      <section className="tgate__thoughts-quote" aria-live="polite">
        <p className="tgate__eyebrow">{String(quoteIndex + 1).padStart(2, '0')} / 04</p>
        <blockquote key={activeQuote.id} className="tgate__quote-text">
          「{activeQuote.quote}」
        </blockquote>
        <p className="tgate__quote-context">
          {activeQuote.date} · {activeQuote.context}
        </p>
      </section>

      <section className="tgate__hud tgate__thoughts-hud">
        <div className={`tgate__bar${ready ? ' tgate__bar--ready' : ''}`}>
          <nav className="tgate__chips" aria-label="切换短札">
            {GATE_QUOTES.map((quote, index) => (
              <button
                key={quote.id}
                type="button"
                className="tgate__chip"
                aria-current={quoteIndex === index ? 'true' : undefined}
                onClick={() => selectQuote(index)}
              >
                0{index + 1}
              </button>
            ))}
          </nav>
          <p className="tgate__hint" aria-hidden="true">← → 切换短札</p>
          <button ref={enterRef} type="button" className="tgate__enter" onClick={triggerLift}>
            进入感悟
          </button>
        </div>
      </section>

      <div className="tgate__exit-curtain tgate__exit-curtain--top" aria-hidden="true" />
      <div className="tgate__exit-curtain tgate__exit-curtain--bottom" aria-hidden="true" />
    </div>
  )
}

export default ThoughtsGate
