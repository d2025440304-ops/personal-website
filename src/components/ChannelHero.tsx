import { memo } from 'react'
import { useHeroParallax } from './useHeroParallax'
import './Hero.css'

type Props = {
  channel: 'life' | 'study' | 'thoughts'
  lines: string[]
  lede: string
  hueVar: string
  hue2Var: string
  primaryLabel: string
  primaryHref: string
  secondaryLabel: string
  secondaryHref: string
}

/** 生活 / 学习 / 感悟共用首屏骨架，按频道注入摄影底图 */
function ChannelHero({
  channel,
  lines,
  lede,
  primaryLabel,
  primaryHref,
  secondaryLabel,
  secondaryHref,
}: Props) {
  const { rootRef, mediaRef } = useHeroParallax<HTMLElement>()
  const en = channel.toUpperCase()

  return (
    <section className={`hero hero--${channel}`} id="top" ref={rootRef}>
      <div className="hero__media film-grain" aria-hidden="true">
        <div className="hero__parallax" ref={mediaRef}>
          {channel === 'life' && (
            <img className="hero__img hero__img--life" src="/covers/rooftop.webp" alt="" width="1192" height="1164" decoding="async" fetchPriority="high" />
          )}
          {channel === 'study' && (
            <img className="hero__img hero__img--study" src="/covers/rooftop.webp" alt="" width="1192" height="1164" decoding="async" fetchPriority="high" />
          )}
        </div>
        {channel === 'study' && <div className="hero__blueprint" />}
        {channel === 'thoughts' && (
          <img className="hero__doves" src="/covers/doves.webp" alt="" width="506" height="508" decoding="async" fetchPriority="high" />
        )}
        <div className="hero__scrim" />
        <div className="hero__strips">
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i} className="hero__strip" style={{ '--i': i } as React.CSSProperties} />
          ))}
        </div>
      </div>

      <div className="hero__sign street-sign" aria-hidden="true">
        <span>DBEXY.ME / {en}</span>
        <span>{en} CHANNEL</span>
      </div>

      <div className="container hero__inner">
        <h1 className="hero__title">
          {lines.map((line, i) => (
            <span className="hero__line" key={line}>
              <span style={{ animationDelay: `${160 + i * 85}ms` }}>{line}</span>
            </span>
          ))}
        </h1>
        <div className="hero__foot">
          <p className="hero__lede">{lede}</p>
          <div className="hero__actions">
            <a className="btn btn--solid" href={primaryHref}>{primaryLabel}</a>
            <a className="btn btn--ghost" href={secondaryHref}>{secondaryLabel}</a>
          </div>
        </div>
      </div>
    </section>
  )
}

export default memo(ChannelHero)
