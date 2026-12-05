import { useEffect, useRef, useState, type CSSProperties } from 'react'
import rooftopSky from '../assets/rooftop-sky.webp'
import avatar from '../assets/avatar.webp'
import { useSiteContent } from './siteContentContext'
import './Hero.css'

/**
 * 技术频道首屏
 * 照片先以错位竖切片出现，再对齐铺满视口；
 * 移动端正向拆成「上图下文」，避免把桌面构图简单缩小。
 */
const SLICES = [0, 1, 2, 3, 4]

function Hero() {
  const { tech } = useSiteContent()
  const hero = tech.hero
  const [loginOpen, setLoginOpen] = useState(false)
  const portraitRef = useRef<HTMLElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const bgSrc = hero.bgImage?.trim() || rooftopSky
  const avatarSrc = hero.avatarImage?.trim() || avatar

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
      // 如果焦点在弹层里，关闭后归还给触发按钮；否则 Tab 顺序会突然丢回文档开头。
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
    <section className="hero hero--tech" id="top">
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

      <div className="container hero__inner">
        <div className="hero__copy">
          {hero.kicker && <p className="hero__kicker">{hero.kicker}</p>}
          <h1 className="hero__title">
            {hero.lines.map((line, i) => (
              <span className="hero__line" key={`${i}-${line}`}>
                <span style={{ animationDelay: `${150 + i * 70}ms` }}>{line}</span>
              </span>
            ))}
          </h1>
          <p className="hero__lede">{hero.lede}</p>
          {(hero.primaryLabel || hero.secondaryLabel) && (
            <div className="hero__actions">
              {hero.primaryLabel && (
                <a className="btn btn--solid" href="#projects">
                  {hero.primaryLabel}
                </a>
              )}
              {hero.secondaryLabel && (
                <a className="btn btn--ghost" href="#contact">
                  {hero.secondaryLabel}
                </a>
              )}
            </div>
          )}
        </div>

        <figure className="hero__portrait" ref={portraitRef}>
          <button
            type="button"
            ref={triggerRef}
            className="hero__portrait-button"
            aria-label="打开本人登录入口"
            aria-expanded={loginOpen}
            aria-controls="owner-login-entry"
            onClick={() => setLoginOpen((open) => !open)}
          >
            <img src={avatarSrc} alt="" width="260" height="260" />
          </button>
          {loginOpen && (
            <div className="hero__owner-login" id="owner-login-entry">
              <a href="/?admin=1">本人登录</a>
              <span>内容管理入口</span>
            </div>
          )}
          {hero.avatarCaption && <figcaption>{hero.avatarCaption}</figcaption>}
        </figure>
      </div>

      {hero.scrollHint !== '' && (
        <a className="hero__next" href="#doves" aria-label="继续向下滚动">
          {hero.scrollHint || '向下'}
        </a>
      )}
    </section>
  )
}

export default Hero
