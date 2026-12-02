import { useCallback, useEffect, useState } from 'react'
import { THOUGHTS_FRAGMENTS } from '../data/thoughts'

const GATE_FRAGMENTS = THOUGHTS_FRAGMENTS.slice(0, 4)
import { useThemeGate } from './useThemeGate'
import './ThemeGate.css'

type Props = { onLift: () => void; onDone: () => void; onBackToPortal: () => void }

/** 感悟开场：纯黑中双鸽一次飞入显影，中央落一句短札 */
function ThoughtsGate(props: Props) {
  const { ready, lifting, enterRef, triggerLift, onBackToPortal } = useThemeGate(props, 980)
  const [index, setIndex] = useState(0)
  const fragment = GATE_FRAGMENTS[index]
  const select = useCallback((next: number) => setIndex((next + GATE_FRAGMENTS.length) % GATE_FRAGMENTS.length), [])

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
    <div className={`tgate tgate--thoughts ${lifting ? 'tgate--lifting' : ''}`} role="dialog" aria-modal="true" aria-label="感悟开场：白鸽显影">
      <div className="tgate__half tgate__half--top" /><div className="tgate__half tgate__half--bottom" /><div className="tgate__seam" />
      <div className="tgate__stage tgate__stage--thoughts">
        <img className="tgate__doves" src="/covers/doves.webp" alt="" width="506" height="508" decoding="async" fetchPriority="high" />
        <figure className="tgate__quote-card tgate__quote-card--visible">
          <blockquote className="tgate__quote-text">“{fragment.quote}”</blockquote>
          <figcaption className="tgate__quote-context">{fragment.context}</figcaption>
        </figure>
      </div>
      <div className="tgate__top-actions">
        <button type="button" className="tgate__top-btn" onClick={onBackToPortal}>切换入口</button>
        <button type="button" className="tgate__top-btn" onClick={triggerLift}>直接进入</button>
      </div>
      <div className="tgate__hud"><div className="container">
        <div className="tgate__summary">
          <div><p className="tgate__eyebrow">THOUGHTS / NOTES</p><h1 className="tgate__title">思绪已定</h1></div>
          <p className="tgate__detail">短句不解释，留一点回声。</p>
        </div>
        <div className={`tgate__bar ${ready ? 'tgate__bar--ready' : ''}`}>
          <div className="tgate__chips" role="navigation" aria-label="切换短札">
            {GATE_FRAGMENTS.map((f, i) => <button key={f.id} type="button" className="tgate__chip" aria-current={i === index ? 'true' : undefined} onClick={() => select(i)}>{String(i + 1).padStart(2, '0')}</button>)}
          </div>
          <p className="tgate__hint">← → 切换 · Enter 进入</p>
          <button ref={enterRef} type="button" className="btn btn--solid tgate__enter" onClick={triggerLift}>进入感悟</button>
        </div>
      </div></div>
    </div>
  )
}

export default ThoughtsGate
