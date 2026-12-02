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
  /** 右侧氛围影像；只承担视觉节奏，不把频道内容硬套到图片来源 */
  art: string
  artWidth: number
  artHeight: number
  /** 右下角竖排空间标记 */
  mark: string
  artPosition?: string
  artPositionMobile?: string
  /** photo：整幅照片；emblem：黑底封面按原始尺寸居中，不强行拉伸 */
  artMode?: 'photo' | 'emblem'
}

/**
 * 频道共用首屏
 * 与技术首屏共用满屏编辑构图；每个频道只替换色相、文案和右侧影像。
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
  art,
  artWidth,
  artHeight,
  mark,
  artPosition = 'center',
  artPositionMobile = 'center 22%',
  artMode = 'photo',
}: Props) {
  return (
    <section
      className={`hero hero--channel${artMode === 'emblem' ? ' hero--emblem' : ''}`}
      id="top"
      style={
        {
          '--hero-hue': `var(${hueVar})`,
          '--hero-hue-2': `var(${hue2Var})`,
          '--art-position': artPosition,
          '--art-position-mobile': artPositionMobile,
        } as CSSProperties
      }
    >
      <div className="hero__media" aria-hidden="true">
        <img
          className="hero__photo"
          src={art}
          alt=""
          width={artWidth}
          height={artHeight}
          decoding="async"
          fetchPriority="high"
        />
      </div>
      <div className="hero__light" aria-hidden="true" />
      <div className="hero__grid" aria-hidden="true" />

      <div className="container hero__inner">
        <div className="hero__copy">
          <h1 className="hero__title">
            {lines.map((line, i) => (
              <span className="hero__line" key={line}>
                <span className="text-sheen" style={{ animationDelay: `${140 + i * 100}ms` }}>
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
      </div>

      <span className="hero__mark" aria-hidden="true">
        {mark}
      </span>
    </section>
  )
}

export default ChannelHero
