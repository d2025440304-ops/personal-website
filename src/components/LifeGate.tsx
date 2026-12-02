import { useCallback, useEffect, useState } from 'react'
import { LIFE_GATE_FRAMES } from '../data/life'
import { useThemeGate } from './useThemeGate'
import './ThemeGate.css'

type Props = { onLift: () => void; onDone: () => void; onBackToPortal: () => void }

/** 生活开场：胶片快门一次打开，露出底部人群剪影与暗盒索引 */
function LifeGate(props: Props) {
  const { ready, lifting, enterRef, triggerLift, onBackToPortal } = useThemeGate(props, 1050)
  const [index, setIndex] = useState(0)
  const frame = LIFE_GATE_FRAMES[index]
  const select = useCallback((next: number) => setIndex((next + LIFE_GATE_FRAMES.length) % LIFE_GATE_FRAMES.length), [])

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
    <div className={`tgate tgate--life ${lifting ? 'tgate--lifting' : ''}`} role="dialog" aria-modal="true" aria-label="生活开场：暗室快门">
      <div className="tgate__half tgate__half--top" /><div className="tgate__half tgate__half--bottom" /><div className="tgate__seam" />
      <div className="tgate__stage tgate__stage--life">
        <div className="tgate__film-photo film-grain" aria-hidden="true">
          <img src="/covers/stage.webp" alt="" width="330" height="332" decoding="async" fetchPriority="high" />
          <span className="tgate__shutter" />
        </div>
        <div className="tgate__life-copy">
          <p className="tgate__eyebrow">{frame.frameNo} · {frame.exposure}</p>
          <p className="tgate__bigline">卷到第 {frame.frameNo} 格</p>
        </div>
      </div>
      <div className="tgate__top-actions">
        <button type="button" className="tgate__top-btn" onClick={onBackToPortal}>切换入口</button>
        <button type="button" className="tgate__top-btn" onClick={triggerLift}>直接进入</button>
      </div>
      <div className="tgate__hud"><div className="container">
        <div className="tgate__summary">
          <div><p className="tgate__eyebrow">LIFE / CONTACT SHEET</p><h1 className="tgate__title">{frame.place}，{frame.title}</h1></div>
          <p className="tgate__detail">{frame.date} · {frame.exposure}</p>
        </div>
        <div className={`tgate__bar ${ready ? 'tgate__bar--ready' : ''}`}>
          <div className="tgate__chips" role="navigation" aria-label="切换底片帧">
            {LIFE_GATE_FRAMES.map((f, i) => <button key={f.frameNo} type="button" className="tgate__chip" aria-current={i === index ? 'true' : undefined} onClick={() => select(i)}>{f.frameNo}</button>)}
          </div>
          <p className="tgate__hint">← → 切帧 · Enter 进入</p>
          <button ref={enterRef} type="button" className="btn btn--solid tgate__enter" onClick={triggerLift}>进入生活</button>
        </div>
      </div></div>
    </div>
  )
}

export default LifeGate
