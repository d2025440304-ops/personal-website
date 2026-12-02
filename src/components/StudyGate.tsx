import { useCallback, useEffect, useState } from 'react'
import { STUDY_GATE_GRAPH } from '../data/study'
import { useThemeGate } from './useThemeGate'
import './ThemeGate.css'

type Props = { onLift: () => void; onDone: () => void; onBackToPortal: () => void }

/** 学习开场：深黑工程坐标矩阵，四个知识簇逐层点亮 */
function StudyGate(props: Props) {
  const { ready, lifting, enterRef, triggerLift, onBackToPortal } = useThemeGate(props, 880)
  const [index, setIndex] = useState(0)
  const cluster = STUDY_GATE_GRAPH[index]
  const select = useCallback((next: number) => setIndex((next + STUDY_GATE_GRAPH.length) % STUDY_GATE_GRAPH.length), [])

  useEffect(() => {
    if (!ready) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); select(index - 1) }
      if (e.key === 'ArrowRight') { e.preventDefault(); select(index + 1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, ready, select])

  return (
    <div className={`tgate tgate--study ${lifting ? 'tgate--lifting' : ''}`} role="dialog" aria-modal="true" aria-label="学习开场：坐标矩阵">
      <div className="tgate__half tgate__half--top" /><div className="tgate__half tgate__half--bottom" /><div className="tgate__seam" />
      <div className="tgate__stage tgate__stage--study" aria-hidden="true">
        <div className="tgate__matrix" />
        <div className="tgate__study-panel">
          <span className="tgate__study-index">0{index + 1}</span>
          <h2>{cluster.label}</h2>
          <p>{cluster.nodes.join(' / ')}</p>
        </div>
      </div>
      <div className="tgate__top-actions">
        <button type="button" className="tgate__top-btn" onClick={onBackToPortal}>切换入口</button>
        <button type="button" className="tgate__top-btn" onClick={triggerLift}>直接进入</button>
      </div>
      <div className="tgate__hud"><div className="container">
        <div className="tgate__summary">
          <div><p className="tgate__eyebrow">STUDY / GRAPH</p><h1 className="tgate__title">概念已连线</h1></div>
          <p className="tgate__detail">先把因果线画出来，再往里填细节。</p>
        </div>
        <div className={`tgate__bar ${ready ? 'tgate__bar--ready' : ''}`}>
          <div className="tgate__chips" role="navigation" aria-label="切换知识主线">
            {STUDY_GATE_GRAPH.map((c, i) => <button key={c.label} type="button" className="tgate__chip" aria-current={i === index ? 'true' : undefined} onClick={() => select(i)}>{c.label}</button>)}
          </div>
          <p className="tgate__hint">← → 切换 · Enter 进入</p>
          <button ref={enterRef} type="button" className="btn btn--solid tgate__enter" onClick={triggerLift}>进入学习</button>
        </div>
      </div></div>
    </div>
  )
}

export default StudyGate
