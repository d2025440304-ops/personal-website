import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { STUDY_GATE_GRAPH } from '../data/study'
import { prefersReducedMotion } from './motion'
import './ThemeGate.css'

type Props = {
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

const LIFT_MS = 1100
const ENTRANCE_MS = 1200

function StudyGate({ onLift, onDone, onBackToPortal }: Props) {
  const [activeCluster, setActiveCluster] = useState(0)
  const [ready, setReady] = useState(false)
  const [lifting, setLifting] = useState(false)
  const enterRef = useRef<HTMLButtonElement>(null)
  const activeRef = useRef(0)
  const liftingRef = useRef(false)

  const selectCluster = useCallback((index: number) => {
    const next = (index + STUDY_GATE_GRAPH.length) % STUDY_GATE_GRAPH.length
    activeRef.current = next
    setActiveCluster(next)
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
        selectCluster(activeRef.current - 1)
      } else if (event.key === 'ArrowRight' && ready) {
        event.preventDefault()
        selectCluster(activeRef.current + 1)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, selectCluster, triggerLift])

  const active = STUDY_GATE_GRAPH[activeCluster]

  return (
    <div
      className={`tgate tgate--study${lifting ? ' tgate--lifting' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="学习开场：知识脉络点亮"
    >
      <div className="tgate__study-grid" aria-label="学习知识主线">
        {STUDY_GATE_GRAPH.map((cluster, index) => {
          const isActive = activeCluster === index
          return (
            <button
              key={cluster.id}
              type="button"
              className={`tgate__study-column${isActive ? ' tgate__study-column--active' : ''}`}
              style={{ '--column-index': index } as CSSProperties}
              aria-pressed={isActive}
              onClick={() => selectCluster(index)}
            >
              <span className="tgate__study-heading">
                <span className="tgate__study-number">0{index + 1}</span>
                <span className="tgate__study-label">{cluster.label}</span>
              </span>
              <span className="tgate__study-sub">{cluster.sub}</span>
              <span className="tgate__study-nodes">
                {cluster.nodes.map((node, nodeIndex) => (
                  <span className="tgate__study-node" key={node}>
                    <span className="tgate__study-node-index">
                      {String(nodeIndex + 1).padStart(2, '0')}
                    </span>
                    {node}
                  </span>
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <div className="tgate__study-scan" aria-hidden="true" />

      <header className="tgate__meta">
        <p className="tgate__line">
          <span className="tgate__badge">02 / STUDY</span>
          <span>知识索引 · {STUDY_GATE_GRAPH.length} 条主线</span>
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

      <section className="tgate__hud tgate__study-hud" aria-live="polite">
        <div className="tgate__summary">
          <div>
            <p className="tgate__eyebrow">
              主线 0{activeCluster + 1} · {active.nodes.length} 个概念
            </p>
            <h1 className="tgate__title">{active.label}</h1>
          </div>
          <p className="tgate__detail">{active.sub}</p>
        </div>
        <div className={`tgate__bar${ready ? ' tgate__bar--ready' : ''}`}>
          <nav className="tgate__chips" aria-label="切换知识主线">
            {STUDY_GATE_GRAPH.map((cluster, index) => (
              <button
                key={cluster.id}
                type="button"
                className="tgate__chip"
                aria-current={activeCluster === index ? 'true' : undefined}
                onClick={() => selectCluster(index)}
              >
                0{index + 1}
              </button>
            ))}
          </nav>
          <p className="tgate__hint" aria-hidden="true">
            {active.nodes.length} 个节点 · ← → 切换主线
          </p>
          <button ref={enterRef} type="button" className="tgate__enter" onClick={triggerLift}>
            进入学习
          </button>
        </div>
      </section>

      <div className="tgate__exit-curtain tgate__exit-curtain--top" aria-hidden="true" />
      <div className="tgate__exit-curtain tgate__exit-curtain--bottom" aria-hidden="true" />
    </div>
  )
}

export default StudyGate
