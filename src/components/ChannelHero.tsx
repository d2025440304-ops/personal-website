import { useEffect, useRef, type CSSProperties } from 'react'
import './Hero.css'

type Props = {
  lines: string[]
  lede: string
  hueVar: string
  hue2Var: string
  primaryLabel: string
  primaryHref: string
  secondaryLabel: string
  secondaryHref: string
}

const FOLLOW = 0.08

/**
 * 频道共用首屏
 * 与技术首屏共用 Hero.css 与鼠标跟随光场，仅按频道替换标题与环境光色相。
 */
function ChannelHero({
  lines,
  lede,
  hueVar,
  hue2Var,
  primaryLabel,
  primaryHref,
  secondaryLabel,
  secondaryHref,
}: Props) {
  const heroRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const hero = heroRef.current
    if (!hero || !window.matchMedia('(pointer: fine)').matches) return
    // 减弱动效时连这层跟着指针缓动的光也不要动
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const cur = { x: 0.68, y: 0.32 }
    const target = { ...cur }
    let raf = 0

    const tick = () => {
      cur.x += (target.x - cur.x) * FOLLOW
      cur.y += (target.y - cur.y) * FOLLOW
      hero.style.setProperty('--mx', `${cur.x * 100}%`)
      hero.style.setProperty('--my', `${cur.y * 100}%`)
      raf =
        Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) > 0.001
          ? requestAnimationFrame(tick)
          : 0
    }

    const onMove = (e: PointerEvent) => {
      const r = hero.getBoundingClientRect()
      target.x = (e.clientX - r.left) / r.width
      target.y = (e.clientY - r.top) / r.height
      if (!raf) raf = requestAnimationFrame(tick)
    }

    hero.addEventListener('pointermove', onMove)
    return () => {
      hero.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <section
      className="hero"
      id="top"
      ref={heroRef}
      style={
        {
          '--hero-hue': `var(${hueVar})`,
          '--hero-hue-2': `var(${hue2Var})`,
        } as CSSProperties
      }
    >
      <div className="hero__light" aria-hidden="true" />
      <div className="hero__grid" aria-hidden="true" />

      <div className="container hero__inner">
        <h1 className="hero__title">
          {lines.map((line, i) => (
            <span className="hero__line" key={line}>
              <span className="text-sheen" style={{ animationDelay: `${120 + i * 90}ms` }}>
                {line}
              </span>
            </span>
          ))}
        </h1>

        <div className="hero__foot">
          <p className="hero__lede">{lede}</p>

          <div className="hero__actions">
            <a className="btn btn--solid" href={primaryHref}>
              {primaryLabel}
            </a>
            <a className="btn btn--ghost" href={secondaryHref}>
              {secondaryLabel}
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

export default ChannelHero
