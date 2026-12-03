import doves from '../assets/void-doves.webp'
import liveFrame from '../assets/live-frame.webp'
import type { ChannelId } from '../data/channels'
import './Hero.css'

type Props = {
  /** 频道 id：首屏插图与 --channel-hero 修饰类都由它决定，不再从色相变量里截字符串 */
  channel: ChannelId
  lines: string[]
  lede: string
  primaryLabel: string
  primaryHref: string
  secondaryLabel: string
  secondaryHref: string
}

/**
 * 频道首屏
 * 不再复用技术首屏的图像机制：生活用黑场白鸽，感悟用现场颗粒，
 * 学习保持纯排版；三者通过不同视觉密度区分开。
 */
function ChannelHero({
  channel,
  lines,
  lede,
  primaryLabel,
  primaryHref,
  secondaryLabel,
  secondaryHref,
}: Props) {
  const art = channel === 'life' ? doves : channel === 'thoughts' ? liveFrame : null

  return (
    <section className={`channel-hero channel-hero--${channel}`} id="top">
      {art && (
        <img
          className="channel-hero__art"
          src={art}
          alt=""
          width={channel === 'life' ? 506 : 330}
          height={channel === 'life' ? 508 : 332}
          aria-hidden="true"
        />
      )}

      <div className="container channel-hero__inner">
        <div className="channel-hero__copy">
          <h1 className="channel-hero__title">
            {lines.map((line, i) => (
              <span className="channel-hero__line" key={i}>
                <span style={{ animationDelay: `${100 + i * 70}ms` }}>{line}</span>
              </span>
            ))}
          </h1>
          <p className="channel-hero__lede">{lede}</p>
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
