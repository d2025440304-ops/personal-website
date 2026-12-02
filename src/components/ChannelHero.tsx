import type { CSSProperties } from 'react'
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

/**
 * 频道共用首屏。以内容和清楚的版面进入频道，不运行独立的鼠标追踪循环。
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
  const channelNumber = hueVar === '--hue-life' ? '01' : hueVar === '--hue-study' ? '02' : '04'
  const channelLabel = hueVar === '--hue-life' ? '生活' : hueVar === '--hue-study' ? '学习' : '感悟'

  return (
    <section
      className="hero hero--channel"
      id="top"
      style={
        {
          '--hero-hue': `var(${hueVar})`,
          '--hero-hue-2': `var(${hue2Var})`,
        } as CSSProperties
      }
    >
      <span className="hero__channel-mark" aria-hidden="true">{channelNumber}</span>
      <div className="container hero__channel-inner">
        <p className="hero__kicker">DAI <span>个人主页 / {channelLabel}</span></p>

        <h1 className="hero__title">
          {lines.map((line, i) => (
            <span className={`hero__line ${i === lines.length - 1 ? 'hero__line--accent' : ''}`} key={line}>
              {line}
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
