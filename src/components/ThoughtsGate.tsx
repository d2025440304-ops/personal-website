import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { THOUGHTS_FRAGMENTS } from '../data/thoughts'
import { isEditableTarget, isEscapeKey, shouldIgnoreGlobalKey } from './gate-keys'
import './ThemeGate.css'

type Props = {
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

const LIFT_MS = 1100
const CONDENSE_MS = 2600

type Particle = {
  x0: number
  y0: number
  tx: number
  ty: number
  r: number
  alpha: number
}

type Ripple = {
  x: number
  y: number
  born: number
  duration: number
  maxR: number
}

function makeParticles(): Particle[] {
  const list: Particle[] = []
  for (let i = 0; i < 96; i++) {
    const angle = (i / 96) * Math.PI * 2 + (i % 7) * 0.21
    const spread = 0.22 + ((i * 37) % 100) / 140
    list.push({
      x0: 0.5 + Math.cos(angle) * spread * 0.65,
      y0: 0.48 + Math.sin(angle) * spread * 0.55,
      tx: 0.24 + (i / 95) * 0.52,
      ty: 0.45 + Math.sin(i * 0.45) * 0.04,
      r: 1 + (i % 3) * 0.6,
      alpha: 0.24 + (i % 5) * 0.1,
    })
  }
  return list
}

const PARTICLES = makeParticles()
const GATE_QUOTES = THOUGHTS_FRAGMENTS.slice(0, 4)

/**
 * 「感悟」开场：暗室光波涟漪与思绪凝聚
 *   - 0 -> 2.6s：同心光波从静水中心泛开，96 颗微光粒子缓缓收敛成句
 *   - ready 态：轻触/点击画面任意位置即可激起新的柔和涟漪；可切换 4 句短札
 */
function ThoughtsGate({ onLift, onDone, onBackToPortal }: Props) {
  const [quoteIdx, setQuoteIdx] = useState(0)
  const [ready, setReady] = useState(false)
  const [lifting, setLifting] = useState(false)
  const [seam, setSeam] = useState('50vh')

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const enterRef = useRef<HTMLButtonElement>(null)
  const liftingRef = useRef(false)
  const liftTimerRef = useRef<number | null>(null)
  const readyRef = useRef(false)
  const quoteRef = useRef(0)

  const animRef = useRef({
    start: 0,
    raf: 0,
    reduced: false,
    ripples: [] as Ripple[],
  })

  const drawScene = useCallback(function tick() {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return

    const st = animRef.current
    const now = performance.now()
    const elapsed = now - st.start
    let keepGoing = false

    let progress = 1
    if (!readyRef.current && !st.reduced) {
      progress = Math.min(1, elapsed / CONDENSE_MS)
      if (progress < 1) {
        keepGoing = true
      } else {
        readyRef.current = true
        setReady(true)
      }
    }

    ctx.clearRect(0, 0, w, h)

    // 暮紫径向光场
    const cy = h * 0.45
    const bg = ctx.createRadialGradient(w * 0.5, cy, 18, w * 0.5, cy, Math.max(w, h) * 0.55)
    bg.addColorStop(0, 'rgba(176, 154, 242, 0.14)')
    bg.addColorStop(0.55, 'rgba(176, 154, 242, 0.04)')
    bg.addColorStop(1, 'rgba(10, 13, 19, 0)')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)

    // 开场前段的 3 道自动扩散涟漪
    const autoMaxR = Math.min(w, h) * 0.42
    for (let k = 0; k < 3; k++) {
      const rp = progress - k * 0.22
      if (rp > 0 && rp < 1) {
        const radius = 24 + rp * autoMaxR
        const alpha = (1 - rp) * 0.45
        ctx.strokeStyle = `rgba(176, 154, 242, ${alpha})`
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.arc(w * 0.5, cy, radius, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    // 用户点击激起的涟漪
    st.ripples = st.ripples.filter((r) => now - r.born < r.duration)
    if (st.ripples.length > 0) keepGoing = true
    st.ripples.forEach((r) => {
      const p = (now - r.born) / r.duration
      const eased = 1 - Math.pow(1 - p, 2)
      const alpha = (1 - p) * 0.55
      ctx.strokeStyle = `rgba(196, 178, 250, ${alpha})`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(r.x, r.y, 12 + eased * r.maxR, 0, Math.PI * 2)
      ctx.stroke()
    })

    // 收敛微光粒子
    const eased = 1 - Math.pow(1 - progress, 3)
    PARTICLES.forEach((pt) => {
      const px = (pt.x0 + (pt.tx - pt.x0) * eased) * w
      const py = (pt.y0 + (pt.ty - pt.y0) * eased) * h
      ctx.fillStyle = `rgba(218, 206, 255, ${pt.alpha * (0.5 + 0.5 * eased)})`
      ctx.beginPath()
      ctx.arc(px, py, pt.r, 0, Math.PI * 2)
      ctx.fill()
    })

    if (keepGoing) {
      st.raf = requestAnimationFrame(tick)
    } else {
      st.raf = 0
    }
  }, [])

  const kickDraw = useCallback(() => {
    const st = animRef.current
    if (!st.raf) {
      st.raf = requestAnimationFrame(drawScene)
    }
  }, [drawScene])

  const spawnRipple = useCallback(
    (x: number, y: number) => {
      const st = animRef.current
      if (st.reduced || liftingRef.current) return
      st.ripples.push({
        x,
        y,
        born: performance.now(),
        duration: 1400,
        maxR: Math.min(window.innerWidth, window.innerHeight) * 0.28,
      })
      kickDraw()
    },
    [kickDraw],
  )

  const handleCanvasClick = (e: MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    spawnRipple(e.clientX - rect.left, e.clientY - rect.top)
  }

  const selectQuote = useCallback(
    (idx: number) => {
      if (liftingRef.current) return
      const n = GATE_QUOTES.length
      const next = (idx + n) % n
      quoteRef.current = next
      setQuoteIdx(next)
      spawnRipple(window.innerWidth * 0.5, window.innerHeight * 0.45)
    },
    [spawnRipple],
  )

  /** 开始离场；保存 onDone 定时器，组件提前卸载时可以取消 */
  const triggerLift = useCallback(() => {
    if (liftingRef.current) return
    liftingRef.current = true
    setSeam('48vh')
    setLifting(true)
    onLift()
    liftTimerRef.current = window.setTimeout(() => {
      liftTimerRef.current = null
      onDone()
    }, LIFT_MS)
  }, [onLift, onDone])

  /** 返回门扉；离场开始后不再响应 */
  const backToPortal = useCallback(() => {
    if (liftingRef.current) return
    onBackToPortal()
  }, [onBackToPortal])

  // 提前返回门扉或切换频道时清掉未触发的 onDone，避免旧回调把 App 错推到 done
  useEffect(() => {
    return () => {
      if (liftTimerRef.current !== null) {
        window.clearTimeout(liftTimerRef.current)
        liftTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    const st = animRef.current
    st.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    st.start = performance.now()

    const syncSize = () => {
      const canvas = canvasRef.current
      if (!canvas) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      const ctx = canvas.getContext('2d')
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      drawScene()
    }

    syncSize()
    if (st.reduced) {
      readyRef.current = true
      const timer = window.setTimeout(() => setReady(true), 0)
      window.addEventListener('resize', syncSize)
      return () => {
        window.clearTimeout(timer)
        window.removeEventListener('resize', syncSize)
        cancelAnimationFrame(st.raf)
        st.raf = 0
      }
    }

    kickDraw()
    window.addEventListener('resize', syncSize)
    return () => {
      window.removeEventListener('resize', syncSize)
      cancelAnimationFrame(st.raf)
      st.raf = 0
    }
  }, [drawScene, kickDraw])

  useEffect(() => {
    if (ready) enterRef.current?.focus({ preventScroll: true })
  }, [ready])

  // 全局按键：Escape 回门扉；ready 后方向键切换，Enter 进入；控件本地语义优先
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (liftingRef.current || isEditableTarget(e.target)) return

      if (isEscapeKey(e)) {
        e.preventDefault()
        backToPortal()
        return
      }

      if (shouldIgnoreGlobalKey(e) || !ready) return

      if (e.key === 'Enter') {
        if (e.target instanceof Element && e.target.closest('.tgate__chip, .tgate__enter, .tgate__top-btn')) return
        e.preventDefault()
        triggerLift()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        selectQuote(quoteRef.current - 1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        selectQuote(quoteRef.current + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, selectQuote, triggerLift, backToPortal])

  const activeQuote = GATE_QUOTES[quoteIdx]

  return (
    <div
      className={`tgate ${lifting ? 'tgate--lifting' : ''}`}
      style={{ '--tgate-hue': 'var(--hue-thoughts)', '--seam': seam } as CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-label="感悟开场：光波涟漪凝聚"
    >
      <div className="tgate__half tgate__half--top" aria-hidden="true" />
      <div className="tgate__half tgate__half--bottom" aria-hidden="true" />
      <div className="tgate__seam" aria-hidden="true" />

      <div className="tgate__stage">
        <canvas
          ref={canvasRef}
          className="tgate__canvas tgate__canvas--interactive"
          onClick={handleCanvasClick}
          aria-hidden="true"
        />

        <div className="container tgate__meta">
          <p className="tgate__line">
            <span className="tgate__badge">04 · THOUGHTS</span>
            <span>quiet / room.log</span>
          </p>
          <p className="tgate__subline">
            {ready ? '轻触屏幕可泛起光波涟漪' : '光波扩散中，等待思绪落定…'}
          </p>
        </div>

        <div className="tgate__quote-wrap">
          <blockquote className={`tgate__quote-card ${ready ? 'tgate__quote-card--visible' : ''}`}>
            <p className="tgate__quote-text">「{activeQuote.quote}」</p>
            <footer className="tgate__quote-context">
              {activeQuote.date} · {activeQuote.context}
            </footer>
          </blockquote>
        </div>

        <div className="container tgate__hud">
          <div className={`tgate__bar ${ready ? 'tgate__bar--ready' : ''}`}>
            <nav className="tgate__chips" aria-label="切换短札">
              {GATE_QUOTES.map((q, i) => (
                <button
                  key={q.id}
                  type="button"
                  className="tgate__chip"
                  aria-current={quoteIdx === i ? 'true' : undefined}
                  onClick={() => selectQuote(i)}
                >
                  0{i + 1}
                </button>
              ))}
            </nav>

            <p className="tgate__hint" aria-hidden="true">
              点击画面激起涟漪，按 Enter 进入
            </p>

            <button ref={enterRef} type="button" className="btn tgate__enter" onClick={triggerLift}>
              进入感悟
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

export default ThoughtsGate
