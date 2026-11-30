import { useEffect, useRef, type RefObject } from 'react'
import { LANES, RACE_END, laneAt, type LaneStatus } from './race'

/**
 * 开场竞速的画面层：一张铺满屏幕的 Canvas，画彗星、尾迹、火花和撞线闪光。
 * 文字（端点名、毫秒数）仍然是 DOM，由 Gate 负责；这里只读两样东西：
 *   - clockRef：Gate 推进的比赛时钟（毫秒）
 *   - trackRefs：每条赛道的 DOM 元素，每帧读它的位置，赛道收拢、窗口缩放时画面自动跟上
 * 用 'lighter' 叠加混合，光与光相加，彗星头部和火花交汇处会自然变亮。
 * 比赛结束、粒子散尽、收拢动画走完后停止 requestAnimationFrame，不空转。
 */

// 颜色用 RGB 三元组，拼 rgba() 时只改透明度
const WIN = '169, 189, 255'
const FAIL = '236, 122, 112'
const WHITE = '255, 255, 255'

// 比赛结束后还要继续画多久：等赛道收拢的 CSS 过渡走完（略长于 Gate.css 里的 700ms）
const SETTLE_MS = 1200

// 时钟一帧内跳了这么多，视为"快进"：直接画结果，不放火花和闪光
const JUMP_MS = 250

type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; rgb: string }
type Ring = { x: number; y: number; age: number; rgb: string }

/** 在 (x, y) 炸出一簇火花；dir 为 1 时偏向前方（右），为 -1 时偏向后方（左） */
function burst(out: Spark[], x: number, y: number, rgb: string, count: number, dir: number) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.random() - 0.5) * Math.PI * 1.6 + (dir > 0 ? 0 : Math.PI)
    const speed = 0.15 + Math.random() * 0.75 // 像素/毫秒
    const max = 500 + Math.random() * 700
    out.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: max,
      max,
      rgb: Math.random() < 0.25 ? WHITE : rgb,
    })
  }
}

/** 画一条从 x1 到 x2 的发光横线：外层宽而淡，内层细而亮 */
function glowLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  fill: CanvasGradient | string,
  alpha: number,
) {
  const layers: [number, number][] = [
    [14, 0.12],
    [5, 0.4],
    [1.5, 1],
  ]
  ctx.strokeStyle = fill
  for (const [width, a] of layers) {
    ctx.globalAlpha = a * alpha
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x1, y)
    ctx.lineTo(x2, y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

type Props = {
  clockRef: RefObject<number>
  trackRefs: RefObject<(HTMLDivElement | null)[]>
}

function RaceCanvas({ clockRef, trackRefs }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let w = 0
    let h = 0
    /** 画布像素尺寸跟着窗口走，按设备像素比放大，避免发虚 */
    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    resize()

    const sparks: Spark[] = []
    const rings: Ring[] = []
    const prev: (LaneStatus | null)[] = LANES.map(() => null)
    const cancelAt: number[] = LANES.map(() => 0)
    let flashAt = -1
    let lastClock = clockRef.current
    let endedAt = -1
    let last = performance.now()
    let raf = 0

    /** 画一帧；返回 false 表示画面已经静止，可以停止循环 */
    const frame = (now: number): boolean => {
      const dt = Math.min(now - last, 50)
      last = now
      const t = clockRef.current
      const jumped = t - lastClock > JUMP_MS
      lastClock = t

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'

      LANES.forEach((lane, i) => {
        const el = trackRefs.current[i]
        if (!el) return
        const r = el.getBoundingClientRect()
        // 赛道收拢时高度趋近 0，画面跟着淡出
        const presence = Math.min(r.height / 24, 1)
        if (presence <= 0.01) return

        // 发令前（时钟为 0）赛道上什么都不画
        if (t <= 0) return

        const s = laneAt(lane, i, t)
        const y = r.top + r.height / 2
        const x0 = r.left
        const hx = x0 + s.p * r.width

        // 状态切换的瞬间：失败炸红色火花，撞线炸蓝白火花并闪光，取消开始淡出
        if (prev[i] !== null && prev[i] !== s.status && !jumped) {
          if (s.status === 'failed') {
            burst(sparks, hx, y, FAIL, 46, 1)
            rings.push({ x: hx, y, age: 0, rgb: FAIL })
          } else if (s.status === 'won') {
            burst(sparks, x0 + r.width, y, WIN, 80, -1)
            rings.push({ x: x0 + r.width, y, age: 0, rgb: WIN })
            flashAt = now
          } else if (s.status === 'cancelled') {
            cancelAt[i] = now
          }
        }
        prev[i] = s.status

        if (s.status === 'won') {
          // 胜者：整条赛道点亮
          glowLine(ctx, x0, x0 + r.width, y, `rgb(${WIN})`, presence)
          // 撞线后 600ms 内，沿赛道泛起一道横向的光带，按平方衰减，收得更快
          const age = now - flashAt
          if (flashAt >= 0 && age < 600) {
            const k = 1 - age / 600
            const band = ctx.createLinearGradient(0, y - 140, 0, y + 140)
            band.addColorStop(0, `rgba(${WIN}, 0)`)
            band.addColorStop(0.5, `rgba(${WHITE}, ${0.26 * k * k})`)
            band.addColorStop(1, `rgba(${WIN}, 0)`)
            ctx.fillStyle = band
            ctx.fillRect(0, y - 140, w, 280)
          }
          return
        }

        // 走过的路：从起点到当前位置渐亮
        const rgb = s.status === 'failed' ? FAIL : WIN
        if (hx > x0 + 1) {
          const path = ctx.createLinearGradient(x0, y, hx, y)
          path.addColorStop(0, `rgba(${rgb}, 0)`)
          path.addColorStop(1, `rgba(${rgb}, ${s.status === 'running' ? 0.5 : 0.28})`)
          ctx.strokeStyle = path
          ctx.globalAlpha = presence
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(x0, y)
          ctx.lineTo(hx, y)
          ctx.stroke()
          ctx.globalAlpha = 1
        }

        if (s.status === 'failed') {
          // 失败点留一个暗红的残光
          ctx.fillStyle = `rgba(${FAIL}, ${0.7 * presence})`
          ctx.beginPath()
          ctx.arc(hx, y, 2.5, 0, Math.PI * 2)
          ctx.fill()
          return
        }

        // 彗星：running 时满亮，cancelled 后 350ms 内淡出
        const fade = s.status === 'cancelled' ? Math.max(0, 1 - (now - cancelAt[i]) / 350) : 1
        const alpha = fade * presence
        if (alpha <= 0) return

        const tail = Math.max(120, Math.min(r.width * 0.3, 560))
        const grad = ctx.createLinearGradient(hx - tail, y, hx, y)
        grad.addColorStop(0, `rgba(${WIN}, 0)`)
        grad.addColorStop(0.7, `rgba(${WIN}, 0.45)`)
        grad.addColorStop(1, `rgba(${WHITE}, 1)`)
        glowLine(ctx, hx - tail, hx, y, grad, alpha)

        const head = ctx.createRadialGradient(hx, y, 0, hx, y, 44)
        head.addColorStop(0, `rgba(${WIN}, ${0.6 * alpha})`)
        head.addColorStop(1, `rgba(${WIN}, 0)`)
        ctx.fillStyle = head
        ctx.fillRect(hx - 44, y - 44, 88, 88)
        ctx.fillStyle = `rgba(${WHITE}, ${alpha})`
        ctx.beginPath()
        ctx.arc(hx, y, 2.4, 0, Math.PI * 2)
        ctx.fill()
      })

      // 火花：带一点重力和空气阻力，画成沿速度方向的短线，看起来有运动模糊
      for (let k = sparks.length - 1; k >= 0; k--) {
        const p = sparks[k]
        p.life -= dt
        if (p.life <= 0) {
          sparks.splice(k, 1)
          continue
        }
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 0.0009 * dt
        p.vx *= 0.985
        p.vy *= 0.985
        ctx.strokeStyle = `rgba(${p.rgb}, ${p.life / p.max})`
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(p.x - p.vx * 22, p.y - p.vy * 22)
        ctx.stroke()
      }

      // 冲击环：从事件点向外扩散并淡去
      for (let k = rings.length - 1; k >= 0; k--) {
        const ring = rings[k]
        ring.age += dt
        const k01 = ring.age / 520
        if (k01 >= 1) {
          rings.splice(k, 1)
          continue
        }
        ctx.strokeStyle = `rgba(${ring.rgb}, ${0.6 * (1 - k01)})`
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(ring.x, ring.y, 8 + k01 * 72, 0, Math.PI * 2)
        ctx.stroke()
      }

      ctx.globalCompositeOperation = 'source-over'

      if (t >= RACE_END && endedAt < 0) endedAt = now
      return !(endedAt >= 0 && now - endedAt > SETTLE_MS && sparks.length === 0 && rings.length === 0)
    }

    const loop = (now: number) => {
      raf = frame(now) ? requestAnimationFrame(loop) : 0
    }
    raf = requestAnimationFrame(loop)

    // 循环停了以后窗口再变，补画一帧静止画面
    const onResize = () => {
      resize()
      if (!raf) {
        last = performance.now()
        frame(last)
      }
    }
    window.addEventListener('resize', onResize)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
    }
  }, [clockRef, trackRefs])

  return <canvas className="gate__canvas" ref={canvasRef} aria-hidden="true" />
}

export default RaceCanvas
