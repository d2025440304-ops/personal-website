import type { ChannelId } from '../data/channels'
import doves from '../assets/void-doves.webp'
import liveFrame from '../assets/live-frame.webp'
import { safeImageSrc } from '../security/url'
import { patchHeroLines, useInlineEdit, type InlineTarget } from './inlineEditContext'
import { EditableImageTrigger, EditableText, InlineInspectButton } from './InlineEditable'
import { PhraseBreaks } from './PhraseBreaks'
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
 * 默认生活用黑场白鸽、感悟用现场颗粒、学习纯排版；
 * 后台画布模式下直接点击标题/导语就地编辑，点击/拖拽空白背景区可直接替换频道背景图。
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
  const inline = useInlineEdit()
  const target: InlineTarget = { kind: 'singleton', channel, type: 'hero' }
  const customBg = safeImageSrc(bgImage)
  const art = customBg || (channel === 'life' ? doves : channel === 'thoughts' ? liveFrame : null)

  return (
    <section className={`channel-hero channel-hero--${channel} ${inline ? 'hero--inline-edit' : ''}`} id="top">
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

      <EditableImageTrigger
        target={target}
        imageField="bgImage"
        label="频道背景图"
        hasCustomImage={Boolean(customBg)}
        className="hero__bg-trigger"
      />

      <div className="container channel-hero__inner">
        <div className="channel-hero__copy">
          {(kicker || inline) && (
            <p className="hero__kicker">
              <EditableText
                target={target}
                label="频道眉标"
                field="kicker"
                value={kicker ?? ''}
                placeholder="点击补充顶部眉标（可选）"
              />
            </p>
          )}
          <h1 className="channel-hero__title">
            <EditableText
              target={target}
              label="频道首屏大标题"
              multiline
              value={lines.join('\n')}
              applyValue={patchHeroLines}
            >
              {lines.map((line, i) => (
                <span className="channel-hero__line" key={`${i}-${line}`}>
                  <span className="phrase-break" style={{ animationDelay: `${100 + i * 70}ms` }}>
                    <PhraseBreaks text={line} />
                  </span>
                </span>
              ))}
            </EditableText>
          </h1>
          <p className="channel-hero__lede">
            <EditableText target={target} label="频道首屏导语" field="lede" multiline value={lede} />
          </p>
          {(primaryLabel || secondaryLabel || inline) && (
            <div className="hero__actions">
              {(primaryLabel || inline) && (
                <a className="btn btn--solid" href={primaryHref}>
                  <EditableText target={target} label="主按钮文案" field="primaryLabel" value={primaryLabel ?? ''} placeholder="主按钮" />
                </a>
              )}
              {(secondaryLabel || inline) && (
                <a className="btn btn--ghost" href={secondaryHref}>
                  <EditableText target={target} label="次按钮文案" field="secondaryLabel" value={secondaryLabel ?? ''} placeholder="次按钮" />
                </a>
              )}
              <InlineInspectButton target={target} label="首屏更多设置" />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default ChannelHero
