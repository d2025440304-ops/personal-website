import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { STUDY_GATE_GRAPH } from '../data/study'
import { isEditableTarget, isEscapeKey, shouldIgnoreGlobalKey } from './gate-keys'
import './ThemeGate.css'

type Props = {
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

const LIFT_MS = 1100
const REVEAL_MS = 2700

type GraphNode = {
  cluster: number
  label: string
  isCore: boolean
  /** 归一化世界位置 (-1..1) */
  nx: number
  ny: number
  order: number
}

type GraphEdge = {
  from: number
  to: number
  cluster: number
  cross?: boolean
}

function buildGraph(): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes: GraphNode[] = []
  const edges: GraphEdge[] = []

  // 4 个核心簇呈错落分布
  const cores: [number, number][] = [
    [-0.46, -0.34],
    [0.44, -0.36],
    [-0.42, 0.32],
    [0.46, 0.3],
  ]

  let order = 0
  STUDY_GATE_GRAPH.forEach((cluster, ci) => {
    const [cx, cy] = cores[ci]
    const coreIdx = nodes.length
    nodes.push({
      cluster: ci,
      label: cluster.label,
      isCore: true,
      nx: cx,
      ny: cy,
      order: order++,
    })

    const count = cluster.nodes.length
    cluster.nodes.forEach((label, ni) => {
      const angle = (ni / count) * Math.PI * 2 + ci * 0.55
      const radX = 0.22 + (ni % 2) * 0.06
      const radY = 0.22 + ((ni + 1) % 2) * 0.05
      const nodeIdx = nodes.length
      nodes.push({
        cluster: ci,
        label,
        isCore: false,
        nx: cx + Math.cos(angle) * radX,
        ny: cy + Math.sin(angle) * radY,
        order: order++,
      })
      edges.push({ from: coreIdx, to: nodeIdx, cluster: ci })
    })
  })

  // 核心簇之间的跨层因果连线
  const coreIndices = nodes
    .map((n, i) => (n.isCore ? i : -1))
    .filter((i) => i >= 0)
  for (let i = 0; i < coreIndices.length; i++) {
    for (let j = i + 1; j < coreIndices.length; j++) {
      edges.push({
        from: coreIndices[i],
        to: coreIndices[j],
        cluster: i,
        cross: true,
      })
    }
  }

  return { nodes, edges }
}

const GRAPH = buildGraph()

/**
 * 「学习」开场：知识脉络图谱点亮
 *   - 0 -> 2.7s：概念节点依次浮现，脉络连线逐层点亮，青翠光点沿拓扑边流动
 *   - ready 态：点击底部 4 个主线按钮或画布中心簇，可触发一轮该主线的脉冲重亮
 */
function StudyGate({ onLift, onDone, onBackToPortal }: Props) {
  const [activeCluster, setActiveCluster] = useState(0)
  const [ready, setReady] = useState(false)
  const [lifting, setLifting] = useState(false)
  const [seam, setSeam] = useState('50vh')

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const enterRef = useRef<HTMLButtonElement>(null)
  const liftingRef = useRef(false)
  const liftTimerRef = useRef<number | null>(null)
  const readyRef = useRef(false)
  const clusterRef = useRef(0)

  const animRef = useRef({
    start: 0,
    pulseStart: 0,
    raf: 0,
    reduced: false,
  })

  const drawGraph = useCallback(function tick() {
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
    const pulseElapsed = now - st.pulseStart
    let keepGoing = false

    let progress = 1
    if (!readyRef.current && !st.reduced) {
      progress = Math.min(1, elapsed / REVEAL_MS)
      if (progress < 1) {
        keepGoing = true
      } else {
        readyRef.current = true
        setReady(true)
      }
    }

    const pulseActive = st.pulseStart > 0 && pulseElapsed < 900 && !st.reduced
    if (pulseActive) keepGoing = true

    ctx.clearRect(0, 0, w, h)

    // 青翠径向环境光
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, Math.max(w, h) * 0.55)
    bg.addColorStop(0, 'rgba(78, 196, 168, 0.13)')
    bg.addColorStop(0.6, 'rgba(78, 196, 168, 0.03)')
    bg.addColorStop(1, 'rgba(10, 13, 19, 0)')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)

    // 映射归一化坐标到安全可视区（避开顶部文字和底部 HUD）
    const padX = w < 640 ? 44 : 96
    const topSafe = w < 640 ? 116 : 92
    const botSafe = w < 640 ? 220 : 185
    const availW = Math.max(180, w - padX * 2)
    const availH = Math.max(180, h - topSafe - botSafe)
    const cx = w * 0.5
    const cy = topSafe + availH * 0.5
    const scaleX = availW * 0.46
    const scaleY = availH * 0.44

    const pos = GRAPH.nodes.map((n) => ({
      x: cx + n.nx * scaleX,
      y: cy + n.ny * scaleY,
    }))

    const curCluster = clusterRef.current
    const totalNodes = GRAPH.nodes.length

    // 1. 绘制连线与脉冲光点
    GRAPH.edges.forEach((edge) => {
      const a = pos[edge.from]
      const b = pos[edge.to]
      const gateT = edge.cross ? 0.45 : (GRAPH.nodes[edge.to].order / totalNodes) * 0.72
      const localP = Math.max(0, Math.min(1, (progress - gateT) / 0.25))
      if (localP <= 0) return

      const isFocus = edge.cluster === curCluster || (edge.cross && (GRAPH.nodes[edge.from].cluster === curCluster || GRAPH.nodes[edge.to].cluster === curCluster))
      const alpha = edge.cross
        ? isFocus ? 0.26 : 0.1
        : isFocus ? 0.55 : 0.18

      ctx.strokeStyle = `rgba(78, 196, 168, ${alpha * localP})`
      ctx.lineWidth = isFocus && !edge.cross ? 1.5 : 1
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(a.x + (b.x - a.x) * localP, a.y + (b.y - a.y) * localP)
      ctx.stroke()

      // 开场连线生长或点击切换簇时的光点传播
      if ((localP > 0 && localP < 1) || (pulseActive && isFocus && !edge.cross)) {
        const pt = localP < 1 ? localP : Math.min(1, pulseElapsed / 750)
        const px = a.x + (b.x - a.x) * pt
        const py = a.y + (b.y - a.y) * pt
        ctx.fillStyle = 'rgba(205, 255, 240, 0.92)'
        ctx.beginPath()
        ctx.arc(px, py, 2.8, 0, Math.PI * 2)
        ctx.fill()
      }
    })

    // 2. 绘制节点与概念标签
    GRAPH.nodes.forEach((node, idx) => {
      const nodeGate = (node.order / totalNodes) * 0.68
      const np = Math.max(0, Math.min(1, (progress - nodeGate) / 0.2))
      if (np <= 0) return

      const p = pos[idx]
      const isFocus = node.cluster === curCluster
      const r = node.isCore ? (w < 640 ? 7 : 9) : 3.6

      if (node.isCore && isFocus) {
        ctx.strokeStyle = `rgba(78, 196, 168, ${0.42 * np})`
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(p.x, p.y, r + 7, 0, Math.PI * 2)
        ctx.stroke()
      }

      ctx.fillStyle = node.isCore
        ? isFocus
          ? `rgba(78, 196, 168, ${np})`
          : `rgba(78, 196, 168, ${0.45 * np})`
        : isFocus
          ? `rgba(233, 236, 241, ${0.85 * np})`
          : `rgba(154, 163, 178, ${0.42 * np})`

      ctx.beginPath()
      ctx.arc(p.x, p.y, r * (0.6 + 0.4 * np), 0, Math.PI * 2)
      ctx.fill()

      // 文字标签
      if (node.isCore || w >= 480 || isFocus) {
        ctx.font = node.isCore
          ? '600 13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif'
          : '11px ui-monospace, SFMono-Regular, Menlo, monospace'
        ctx.fillStyle = node.isCore
          ? `rgba(233, 236, 241, ${(isFocus ? 0.96 : 0.6) * np})`
          : `rgba(233, 236, 241, ${(isFocus ? 0.78 : 0.34) * np})`
        ctx.fillText(node.label, p.x + r + 7, p.y + 4)
      }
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
      st.raf = requestAnimationFrame(drawGraph)
    }
  }, [drawGraph])

  const selectCluster = useCallback(
    (idx: number) => {
      if (liftingRef.current) return
      const n = STUDY_GATE_GRAPH.length
      const next = (idx + n) % n
      clusterRef.current = next
      setActiveCluster(next)
      animRef.current.pulseStart = performance.now()
      kickDraw()
    },
    [kickDraw],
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
      drawGraph()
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
  }, [drawGraph, kickDraw])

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
        selectCluster(clusterRef.current - 1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        selectCluster(clusterRef.current + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, selectCluster, triggerLift, backToPortal])

  const active = STUDY_GATE_GRAPH[activeCluster]

  return (
    <div
      className={`tgate ${lifting ? 'tgate--lifting' : ''}`}
      style={{ '--tgate-hue': 'var(--hue-study)', '--seam': seam } as CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-label="学习开场：知识脉络点亮"
    >
      <div className="tgate__half tgate__half--top" aria-hidden="true" />
      <div className="tgate__half tgate__half--bottom" aria-hidden="true" />
      <div className="tgate__seam" aria-hidden="true" />

      <div className="tgate__stage">
        <canvas ref={canvasRef} className="tgate__canvas" aria-hidden="true" />

        <div className="container tgate__meta">
          <p className="tgate__line">
            <span className="tgate__badge">02 · STUDY</span>
            <span>knowledge / graph.map</span>
          </p>
          <p className="tgate__subline">
            {ready
              ? `已点亮 ${STUDY_GATE_GRAPH.length} 条主线，${GRAPH.nodes.length} 个概念节点`
              : '正在连接底层概念与因果边…'}
          </p>
        </div>

        <div className="container tgate__hud">
          <div className="tgate__summary">
            <div>
              <p className="tgate__eyebrow">{active.sub}</p>
              <p className="tgate__title">{active.label}</p>
            </div>
            <p className="tgate__detail">{active.nodes.join(' · ')}</p>
          </div>

          <div className={`tgate__bar ${ready ? 'tgate__bar--ready' : ''}`}>
            <nav className="tgate__chips" aria-label="切换知识主线">
              {STUDY_GATE_GRAPH.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  className="tgate__chip"
                  aria-current={activeCluster === i ? 'true' : undefined}
                  onClick={() => selectCluster(i)}
                >
                  {c.label}
                </button>
              ))}
            </nav>

            <p className="tgate__hint" aria-hidden="true">
              点击切换主线重亮脉冲，按 Enter 进入
            </p>

            <button ref={enterRef} type="button" className="btn tgate__enter" onClick={triggerLift}>
              进入学习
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

export default StudyGate
