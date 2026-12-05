import type { ChannelId } from '../data/channels'
import doves from '../assets/void-doves.webp'
import liveFrame from '../assets/live-frame.webp'
import './Hero.css'

type Props = {
  kicker?: string
  lines: string[]
  lede: string
  channel: ChannelId
  bgImage?: string
  bgAlt?: string
  primaryLabel?: string
  primaryHref: string
  secondaryLabel?: string
  secondaryHref: string
}

/**
 * 频道首屏
 * 默认生活用黑场白鸽、感悟用现场颗粒、学习纯排版；任一频道若设置 bgImage，则在后台立即替换背景图。
 */
function ChannelHero({
  kicker,
  lines,
  lede,
  channel,
  bgImage,
  bgAlt = '',
  primaryLabel,
  primaryHref,
  secondaryLabel,
  secondaryHref,
}: Props) {
  const customBg = bgImage?.trim()
  const art = customBg || (channel === 'life' ? doves : channel === 'thoughts' ? liveFrame : null)

  return (
    <section className={`channel-hero channel-hero--${channel}`} id="top">
      {art && (
        <img
          className={`channel-hero__art ${customBg ? 'channel-hero__art--custom' : ''}`}
          src={art}
          alt={bgAlt}
          width={channel === 'life' ? 506 : 330}
          height={channel === 'life' ? 508 : 332}
          aria-hidden={bgAlt === ''}
        />
      )}

      <div className="container channel-hero__inner">
        <div className="channel-hero__copy">
          {kicker && <p className="hero__kicker">{kicker}</p>}
          <h1 className="channel-hero__title">
            {lines.map((line, i) => (
              <span className="channel-hero__line" key={`${i}-${line}`}>
                <span style={{ animationDelay: `${100 + i * 70}ms` }}>{line}</span>
              </span>
            ))}
          </h1>
          <p className="channel-hero__lede">{lede}</p>
          {(primaryLabel || secondaryLabel) && (
            <div className="hero__actions">
              {primaryLabel && (
                <a className="btn btn--solid" href={primaryHref}>
                  {primaryLabel}
                </a>
              )}
              {secondaryLabel && (
                <a className="btn btn--ghost" href={secondaryHref}>
                  {secondaryLabel}
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default ChannelHero
