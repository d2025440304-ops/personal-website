import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { LIFE_GATE_FRAMES } from '../data/life'
import { isEditableTarget, isEscapeKey, shouldIgnoreGlobalKey } from './gate-keys'
import './ThemeGate.css'

type Props = {
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

const LIFT_MS = 1100
const ROLL_MS = 2300
const SHUTTER_MS = 550

/**
 * 「生活」开场：暗室胶片时间流与快门定格
 *   - 0 -> 2.3s：35mm 胶片从暗室滑过取景框，齿孔与曝光参数实时推进
 *   - 2.3 -> 2.85s：快门闭合瞬间闪过一道暖琥珀曝光光晕，定格到其中一帧
 *   - ready 态：支持切换 4 帧底片查看，按 Enter 或点击「进入生活」掀开幕布
 */
function LifeGate({ onLift, onDone, onBackToPortal }: Props) {
  const [selected, setSelected] = useState(0)
  const [ready, setReady] = useState(false)
  const [lifting, setLifting] = useState(false)
  const [seam, setSeam] = useState('50vh')

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const enterRef = useRef<HTMLButtonElement>(null)
  const liftingRef = useRef(false)
  const liftTimerRef = useRef<number | null>(null)
  const readyRef = useRef(false)
  const selectedRef = useRef(0)

  // 平滑胶片偏移（帧索引单位，0..3）
  const animRef = useRef({
    start: 0,
    curOffset: -0.6,
    targetOffset: 0,
    flash: 0,
    raf: 0,
    reduced: false,
  })

  const drawFrame = useCallback(function tick() {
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
    if (!readyRef.current && !st.reduced) {
      if (elapsed < ROLL_MS) {
        const p = Math.min(1, elapsed / ROLL_MS)
        // 从 -0.8 滚到 2.0 附近再停在 0（首帧），经历多格胶片流转
        const eased = 1 - Math.pow(1 - p, 3)
        st.curOffset = -1.2 + eased * 1.2
        st.targetOffset = 0
        keepGoing = true
      } else if (elapsed < ROLL_MS + SHUTTER_MS) {
        const sp = (elapsed - ROLL_MS) / SHUTTER_MS
        st.curOffset = 0
        st.flash = Math.sin(sp * Math.PI)
        keepGoing = true
      } else {
        st.curOffset = 0
        st.flash = 0
        readyRef.current = true
        setReady(true)
      }
    } else {
      const diff = st.targetOffset - st.curOffset
      if (Math.abs(diff) > 0.002) {
        st.curOffset += diff * 0.14
        keepGoing = true
      } else {
        st.curOffset = st.targetOffset
      }
    }

    ctx.clearRect(0, 0, w, h)

    // 1. 暗室暖琥珀径向氛围光
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.46, 20, w * 0.5, h * 0.46, Math.max(w, h) * 0.55)
    bgGrad.addColorStop(0, 'rgba(232, 168, 96, 0.13)')
    bgGrad.addColorStop(0.55, 'rgba(232, 168, 96, 0.04)')
    bgGrad.addColorStop(1, 'rgba(10, 13, 19, 0)')
    ctx.fillStyle = bgGrad
    ctx.fillRect(0, 0, w, h)

    // 2. 胶片带几何参数
    const compact = w < 640
    const cy = compact ? h * 0.43 : h * 0.45
    const frameW = Math.min(compact ? w * 0.72 : 340, 360)
    const frameH = Math.round(frameW * 0.62)
    const gap = compact ? 18 : 28
    const stepW = frameW + gap
    const stripTop = cy - frameH / 2 - 28
    const stripH = frameH + 56

    // 胶片底带
    ctx.fillStyle = 'rgba(16, 19, 27, 0.92)'
    ctx.fillRect(0, stripTop, w, stripH)
    ctx.strokeStyle = 'rgba(232, 168, 96, 0.18)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, stripTop)
    ctx.lineTo(w, stripTop)
    ctx.moveTo(0, stripTop + stripH)
    ctx.lineTo(w, stripTop + stripH)
    ctx.stroke()

    // 35mm 上下齿孔随胶片滚动
    const sprocketPitch = 28
    const sprocketShift = ((-st.curOffset * stepW) % sprocketPitch + sprocketPitch) % sprocketPitch
    ctx.fillStyle = 'rgba(233, 236, 241, 0.16)'
    for (let sx = sprocketShift - sprocketPitch; sx < w + sprocketPitch; sx += sprocketPitch) {
      ctx.fillRect(sx, stripTop + 8, 12, 8)
      ctx.fillRect(sx, stripTop + stripH - 16, 12, 8)
    }

    // 绘制可见胶片帧
    const n = LIFE_GATE_FRAMES.length
    for (let i = -2; i <= n + 1; i++) {
      const meta = LIFE_GATE_FRAMES[((i % n) + n) % n]
      const fx = w * 0.5 + (i - st.curOffset) * stepW - frameW / 2
      const fy = cy - frameH / 2
      if (fx + frameW < -40 || fx > w + 40) continue

      const dist = Math.abs(i - st.curOffset)
      const active = Math.max(0, 1 - dist)

      // 帧底色
      ctx.fillStyle = `rgba(22, 26, 36, ${0.75 + active * 0.22})`
      ctx.fillRect(fx, fy, frameW, frameH)

      // 帧内暗室暖光抽象构图
      const innerGrad = ctx.createLinearGradient(fx, fy, fx + frameW, fy + frameH)
      innerGrad.addColorStop(0, `rgba(232, 168, 96, ${0.06 + active * 0.18})`)
      innerGrad.addColorStop(0.65, `rgba(112, 122, 240, ${0.04 + active * 0.08})`)
      innerGrad.addColorStop(1, 'rgba(10, 13, 19, 0.2)')
      ctx.fillStyle = innerGrad
      ctx.fillRect(fx + 1, fy + 1, frameW - 2, frameH - 2)

      // 地平线光带
      ctx.fillStyle = `rgba(232, 168, 96, ${0.14 + active * 0.34})`
      ctx.fillRect(fx + 18, fy + frameH * 0.58, frameW - 36, 1.5)

      // 边框
      ctx.strokeStyle = active > 0.6
        ? `rgba(232, 168, 96, ${0.35 + active * 0.55})`
        : 'rgba(233, 236, 241, 0.12)'
      ctx.lineWidth = active > 0.6 ? 1.5 : 1
      ctx.strokeRect(fx, fy, frameW, frameH)

      // 帧内文字标注
      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.fillStyle = `rgba(232, 168, 96, ${0.45 + active * 0.5})`
      ctx.fillText(`FRAME ${meta.frameNo}`, fx + 14, fy + 24)

      ctx.fillStyle = `rgba(233, 236, 241, ${0.35 + active * 0.55})`
      ctx.fillText(meta.date, fx + frameW - 68, fy + 24)

      ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif'
      ctx.fillStyle = `rgba(233, 236, 241, ${0.4 + active * 0.58})`
      ctx.fillText(meta.title, fx + 14, fy + frameH - 36)

      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.fillStyle = `rgba(154, 163, 178, ${0.45 + active * 0.45})`
      ctx.fillText(`${meta.place}  ·  ${meta.exposure}`, fx + 14, fy + frameH - 16)
    }

    // 3. 中央取景框四角标记与对焦十字
    const vx = w * 0.5 - frameW / 2 - 10
    const vy = cy - frameH / 2 - 10
    const vw = frameW + 20
    const vh = frameH + 20
    const corner = 16
    ctx.strokeStyle = readyRef.current ? 'rgba(232, 168, 96, 0.92)' : 'rgba(233, 236, 241, 0.5)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    // 左上
    ctx.moveTo(vx, vy + corner)
    ctx.lineTo(vx, vy)
    ctx.lineTo(vx + corner, vy)
    // 右上
    ctx.moveTo(vx + vw - corner, vy)
    ctx.lineTo(vx + vw, vy)
    ctx.lineTo(vx + vw, vy + corner)
    // 左下
    ctx.moveTo(vx, vy + vh - corner)
    ctx.lineTo(vx, vy + vh)
    ctx.lineTo(vx + corner, vy + vh)
    // 右下
    ctx.moveTo(vx + vw - corner, vy + vh)
    ctx.lineTo(vx + vw, vy + vh)
    ctx.lineTo(vx + vw, vy + vh - corner)
    ctx.stroke()

    // 快门曝光闪光
    if (st.flash > 0.01) {
      ctx.fillStyle = `rgba(255, 238, 210, ${st.flash * 0.28})`
      ctx.fillRect(0, 0, w, h)
    }

    if (keepGoing) {
      st.raf = requestAnimationFrame(tick)
    } else {
      st.raf = 0
    }
  }, [])

  const kickDraw = useCallback(() => {
    const st = animRef.current
    if (!st.raf) {
      st.raf = requestAnimationFrame(drawFrame)
    }
  }, [drawFrame])

  const selectFrame = useCallback(
    (idx: number) => {
      if (liftingRef.current) return
      const n = LIFE_GATE_FRAMES.length
      const next = (idx + n) % n
      selectedRef.current = next
      setSelected(next)
      animRef.current.targetOffset = next
      kickDraw()
    },
    [kickDraw],
  )

  /** 开始离场；保存 onDone 定时器，组件提前卸载时可以取消 */
  const triggerLift = useCallback(() => {
    if (liftingRef.current) return
    liftingRef.current = true
    setSeam('45vh')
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
      drawFrame()
    }

    syncSize()
    if (st.reduced) {
      st.curOffset = 0
      st.targetOffset = 0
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
  }, [drawFrame, kickDraw])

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
        selectFrame(selectedRef.current - 1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        selectFrame(selectedRef.current + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, selectFrame, triggerLift, backToPortal])

  const activeFrame = LIFE_GATE_FRAMES[selected]

  return (
    <div
      className={`tgate ${lifting ? 'tgate--lifting' : ''}`}
      style={{ '--tgate-hue': 'var(--hue-life)', '--seam': seam } as CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-label="生活开场：暗室胶片曝光"
    >
      <div className="tgate__half tgate__half--top" aria-hidden="true" />
      <div className="tgate__half tgate__half--bottom" aria-hidden="true" />
      <div className="tgate__seam" aria-hidden="true" />

      <div className="tgate__stage">
        <canvas ref={canvasRef} className="tgate__canvas" aria-hidden="true" />

        <div className="container tgate__meta">
          <p className="tgate__line">
            <span className="tgate__badge">01 · LIFE</span>
            <span>darkroom / roll-04.film</span>
          </p>
          <p className="tgate__subline">
            {ready ? `已定格第 ${activeFrame.frameNo} 格 · ${activeFrame.exposure}` : '胶片卷动校准中，即将定格曝光…'}
          </p>
        </div>

        <div className="container tgate__hud">
          <div className="tgate__summary">
            <div>
              <p className="tgate__eyebrow">
                {activeFrame.frameNo} · {activeFrame.date} · {activeFrame.place}
              </p>
              <p className="tgate__title">{activeFrame.title}</p>
            </div>
            <p className="tgate__detail">{activeFrame.exposure}</p>
          </div>

          <div className={`tgate__bar ${ready ? 'tgate__bar--ready' : ''}`}>
            <nav className="tgate__chips" aria-label="切换底片帧">
              {LIFE_GATE_FRAMES.map((f, i) => (
                <button
                  key={f.frameNo}
                  type="button"
                  className="tgate__chip"
                  aria-current={selected === i ? 'true' : undefined}
                  onClick={() => selectFrame(i)}
                >
                  {f.frameNo}
                </button>
              ))}
            </nav>

            <p className="tgate__hint" aria-hidden="true">
              ← → 切换底片，按 Enter 进入
            </p>

            <button ref={enterRef} type="button" className="btn tgate__enter" onClick={triggerLift}>
              进入生活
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

export default LifeGate
