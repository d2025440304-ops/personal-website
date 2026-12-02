import type { CSSProperties } from 'react'
import rooftopSky from '../assets/rooftop-sky.webp'
import voidDoves from '../assets/void-doves.webp'
import TiledImage from './TiledImage'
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
  /** 频道首屏视觉：楼顶摄影、黑场白鸽或学习蓝图网格 */
  visual?: 'rooftop' | 'doves' | 'blueprint'
}

/**
 * 频道共用全幅首屏
 * 生活使用暖调楼顶摄影，感悟使用黑场白鸽，学习使用单色建筑网格；
 * 三类视觉都保持满幅、直角和底部编辑排版。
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
  visual = 'blueprint',
}: Props) {
  return (
    <section
      className={`hero hero--channel hero--${visual}`}
      id="top"
      style={
        {
          '--hero-hue': `var(${hueVar})`,
          '--hero-hue-2': `var(${hue2Var})`,
        } as CSSProperties
      }
    >
      {visual === 'rooftop' && (
        <TiledImage
          src={rooftopSky}
          position="var(--hero-image-pos, 58% 30%)"
          className="hero__visual hero__visual--rooftop"
        />
      )}

      {visual === 'doves' && (
        <div className="hero__doves" aria-hidden="true">
          <img src={voidDoves} alt="" width="506" height="508" />
        </div>
      )}

      {visual === 'blueprint' && (
        <div className="hero__blueprint" aria-hidden="true">
          <span className="hero__blueprint-index">02</span>
          <span className="hero__blueprint-rule" />
        </div>
      )}

      <div className="hero__scrim" aria-hidden="true" />

      <div className="container hero__inner">
        <div className="hero__copy">
          <h1 className="hero__title">
            {lines.map((line, i) => (
              <span className="hero__line" key={line}>
                <span className="text-sheen" style={{ animationDelay: `${120 + i * 90}ms` }}>
                  {line}
                </span>
              </span>
            ))}
          </h1>
        </div>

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
