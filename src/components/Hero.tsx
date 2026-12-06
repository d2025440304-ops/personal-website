import { useEffect, useRef, useState, type CSSProperties } from 'react'
import rooftopSky from '../assets/rooftop-sky.webp'
import avatar from '../assets/avatar.webp'
import { safeImageSrc } from '../security/url'
import { useSiteContent } from './siteContentContext'
import { patchHeroLines, useInlineEdit, type InlineTarget } from './inlineEditContext'
import { EditableImageTrigger, EditableText, InlineInspectButton } from './InlineEditable'
import { PhraseBreaks } from './PhraseBreaks'
import './Hero.css'

/**
 * 技术频道首屏
 * 照片先以错位竖切片出现，再对齐铺满视口；
 * 后台画布模式下支持直接点击文字就地编辑，点击或拖拽背景图/头像即可上传替换。
 */
const SLICES = [0, 1, 2, 3, 4]
const TECH_HERO_TARGET: InlineTarget = { kind: 'singleton', channel: 'tech', type: 'hero' }

function Hero() {
  const { tech } = useSiteContent()
  const inline = useInlineEdit()
  const hero = tech.hero
  const [loginOpen, setLoginOpen] = useState(false)
  const portraitRef = useRef<HTMLElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const bgSrc = safeImageSrc(hero.bgImage) || rooftopSky
  const avatarSrc = safeImageSrc(hero.avatarImage) || avatar

  // 入口弹层只负责导航到后台，不把登录表单复制进公开首屏。
  useEffect(() => {
    if (!loginOpen) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (portraitRef.current && event.target instanceof Node && !portraitRef.current.contains(event.target)) {
        setLoginOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setLoginOpen(false)
      if (portraitRef.current?.contains(document.activeElement)) triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [loginOpen])

  return (
    <section className={`hero hero--tech ${inline ? 'hero--inline-edit' : ''}`} id="top">
      <div className="hero__media" aria-hidden="true">
        {SLICES.map((i) => (
          <span
            className="hero__slice"
            key={`${bgSrc}-${i}`}
            style={{ '--i': i, animationDelay: `${i * 45}ms` } as CSSProperties}
          >
            <img
              src={bgSrc}
              alt={hero.bgAlt ?? ''}
              width="1192"
              height="1164"
              fetchPriority={i === 0 ? 'high' : 'auto'}
              loading={i === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
          </span>
        ))}
      </div>
      <div className="hero__scrim" aria-hidden="true" />

      <EditableImageTrigger
        target={TECH_HERO_TARGET}
        imageField="bgImage"
        label="首屏背景图"
        hasCustomImage={Boolean(hero.bgImage?.trim())}
        className="hero__bg-trigger"
      />

      <div className="container hero__inner">
        <div className="hero__copy">
          {(hero.kicker || inline) && (
            <p className="hero__kicker">
              <EditableText
                target={TECH_HERO_TARGET}
                label="顶部眉标"
                field="kicker"
                value={hero.kicker ?? ''}
                placeholder="点击补充顶部眉标（如 Dai · 后端方向）"
              />
            </p>
          )}
          <h1 className="hero__title">
            <EditableText
              target={TECH_HERO_TARGET}
              label="首屏大标题"
              multiline
              value={hero.lines.join('\n')}
              applyValue={patchHeroLines}
            >
              {hero.lines.map((line, i) => (
                <span className="hero__line" key={`${i}-${line}`}>
                  <span className="phrase-break" style={{ animationDelay: `${150 + i * 70}ms` }}>
                    <PhraseBreaks text={line} />
                  </span>
                </span>
              ))}
            </EditableText>
          </h1>
          <p className="hero__lede">
            <EditableText target={TECH_HERO_TARGET} label="首屏导语" field="lede" multiline value={hero.lede} />
          </p>
          {(hero.primaryLabel || hero.secondaryLabel || inline) && (
            <div className="hero__actions">
              {(hero.primaryLabel || inline) && (
                <a className="btn btn--solid" href="#projects">
                  <EditableText target={TECH_HERO_TARGET} label="主按钮文案" field="primaryLabel" value={hero.primaryLabel ?? ''} placeholder="主按钮" />
                </a>
              )}
              {(hero.secondaryLabel || inline) && (
                <a className="btn btn--ghost" href="#contact">
                  <EditableText target={TECH_HERO_TARGET} label="次按钮文案" field="secondaryLabel" value={hero.secondaryLabel ?? ''} placeholder="次按钮" />
                </a>
              )}
              <InlineInspectButton target={TECH_HERO_TARGET} label="首屏更多设置" />
            </div>
          )}
        </div>

        <figure className="hero__portrait" ref={portraitRef}>
          <button
            type="button"
            ref={triggerRef}
            className="hero__portrait-button"
            aria-label={inline ? '技术首屏头像预览' : '打开本人登录入口'}
            aria-expanded={!inline && loginOpen}
            aria-controls={!inline ? 'owner-login-entry' : undefined}
            onClick={() => {
              if (!inline) setLoginOpen((open) => !open)
            }}
          >
            <img src={avatarSrc} alt="" width="260" height="260" />
          </button>
          <EditableImageTrigger
            target={TECH_HERO_TARGET}
            imageField="avatarImage"
            label="头像"
            hasCustomImage={Boolean(hero.avatarImage?.trim())}
            mode="pill"
          />
          {!inline && loginOpen && (
            <div className="hero__owner-login" id="owner-login-entry">
              <a href="/?admin=1">本人登录</a>
              <span>内容管理入口</span>
            </div>
          )}
          {(hero.avatarCaption || inline) && (
            <figcaption>
              <EditableText
                target={TECH_HERO_TARGET}
                label="头像签名"
                field="avatarCaption"
                value={hero.avatarCaption ?? ''}
                placeholder="头像签名"
              />
            </figcaption>
          )}
        </figure>
      </div>

      {hero.scrollHint !== '' && (
        <a className="hero__next" href="#doves" aria-label="继续向下滚动">
          <EditableText
            target={TECH_HERO_TARGET}
            label="向下提示语"
            field="scrollHint"
            value={hero.scrollHint || '向下'}
          />
        </a>
      )}
    </section>
  )
}

export default Hero
