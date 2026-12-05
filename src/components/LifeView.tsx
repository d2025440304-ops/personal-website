import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { type LifeCategory, type LifeMoment } from '../data/life'
import { useSiteContent } from './siteContentContext'
import ChannelHero from './ChannelHero'
import './ChannelViews.css'
import './About.css'

/**
 * 「生活」频道视图
 * 包含暗室胶片风格/自定义首屏、按实际内容自动生成的主题筛选、切片网格与日常坐标。
 */
function LifeView() {
  const { life } = useSiteContent()
  const [category, setCategory] = useState<LifeCategory>('全部')
  const [opened, setOpened] = useState<LifeMoment | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLButtonElement | null>(null)

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(life.moments.map((m) => m.category?.trim()).filter((c): c is string => Boolean(c))),
    )
    return ['全部', ...unique]
  }, [life.moments])

  const activeCategory = categories.includes(category) ? category : '全部'
  const items =
    activeCategory === '全部'
      ? life.moments
      : life.moments.filter((m) => m.category?.trim() === activeCategory)

  // 放大检视是个模态：锁滚动、把焦点交给关闭按钮、Esc 退出，关闭后焦点还给触发它的切片
  useEffect(() => {
    if (!opened) return
    const root = document.documentElement
    const prevOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpened(null)
      if (e.key === 'Tab') e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      root.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      openerRef.current?.focus()
    }
  }, [opened])

  return (
    <div style={{ '--space-hue': 'var(--hue-life)' } as CSSProperties}>
      <ChannelHero
        kicker={life.hero.kicker}
        lines={life.hero.lines}
        lede={life.hero.lede}
        channel="life"
        bgImage={life.hero.bgImage}
        bgAlt={life.hero.bgAlt}
        primaryLabel={life.hero.primaryLabel}
        primaryHref="#moments"
        secondaryLabel={life.hero.secondaryLabel}
        secondaryHref="#rhythm"
      />

      <section className="chapter" id="moments">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">{life.hero.sectionTitle1 || '切片'}</h2>
              {(life.hero.sectionIntro1 ?? '') !== '' && (
                <p className="space__intro">{life.hero.sectionIntro1}</p>
              )}
            </div>

            {categories.length > 1 && (
              <div className="space__filters" role="group" aria-label="按主题筛选切片">
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`space__filter ${activeCategory === c ? 'space__filter--active' : ''}`}
                    aria-pressed={activeCategory === c}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="moments">
            {items.map((item) => {
              const tint = item.accentTint?.trim() || '143 182 213'
              const metaItems = [item.location, item.category].filter(Boolean)
              return (
                <button
                  key={item.id}
                  type="button"
                  className="moment"
                  style={{ '--tint': tint } as CSSProperties}
                  onClick={(e) => {
                    openerRef.current = e.currentTarget
                    setOpened(item)
                  }}
                >
                  <div className="moment__frame">
                    {item.image ? (
                      <img className="moment__img" src={item.image} alt="" loading="lazy" />
                    ) : (
                      <div className="moment__film-overlay" aria-hidden="true">
                        <div className="moment__film-top">
                          <span>{item.frameNo ? `FRAME ${item.frameNo}` : item.category || 'FRAME'}</span>
                          <span>{item.date || ''}</span>
                        </div>
                        <span className="moment__horizon" />
                        <span className="moment__film-exif">{item.exif || ''}</span>
                      </div>
                    )}
                  </div>

                  <div className="moment__body">
                    {metaItems.length > 0 && (
                      <div className="moment__meta">
                        {metaItems.map((val, idx) => (
                          <span key={`${idx}-${val}`}>{val}</span>
                        ))}
                      </div>
                    )}
                    <h3 className="moment__title">{item.title}</h3>
                    <p className="moment__excerpt">{item.excerpt}</p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      <section className="chapter" id="rhythm">
        <div className="container chapter__grid">
          <div>
            <h2 className="chapter__title text-sheen">{life.hero.sectionTitle2 || '日常'}</h2>
            {life.hero.sectionIntro2 && <p className="space__intro">{life.hero.sectionIntro2}</p>}
          </div>

          <div>
            <dl className="about__facts" style={{ marginTop: 0 }}>
              {life.rhythm.map((group) => (
                <div key={group.label}>
                  <dt>{group.label}</dt>
                  <dd className="about__tags" style={{ '--hue': `var(${group.hueVar || '--hue-life'})` } as CSSProperties}>
                    {group.tags.map((tag) => (
                      <span className="about__tag" key={tag}>
                        {tag}
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {opened && (
        <div
          className="moment-modal"
          role="dialog"
          aria-modal="true"
          aria-label={opened.title}
          onClick={() => setOpened(null)}
        >
          <div
            className="moment-modal__card"
            style={{ '--tint': opened.accentTint?.trim() || '143 182 213' } as CSSProperties}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="moment__frame">
              {opened.image ? (
                <img className="moment__img" src={opened.image} alt="" />
              ) : (
                <div className="moment__film-overlay" aria-hidden="true">
                  <div className="moment__film-top">
                    <span>{opened.frameNo ? `FRAME ${opened.frameNo}` : opened.category || 'FRAME'}</span>
                    <span>{opened.date || ''}</span>
                  </div>
                  <span className="moment__horizon" />
                  <span className="moment__film-exif">{opened.exif || ''}</span>
                </div>
              )}
            </div>

            <div className="moment-modal__body">
              {(opened.location || opened.date || opened.exif) && (
                <div className="moment__meta">
                  <span>{[opened.location, opened.date].filter(Boolean).join(' · ')}</span>
                  <span>{opened.exif || ''}</span>
                </div>
              )}
              <h3 className="moment__title">{opened.title}</h3>
              <p className="moment__excerpt">{opened.excerpt}</p>
              <div className="moment-modal__foot">
                <button
                  type="button"
                  className="btn btn--ghost"
                  ref={closeRef}
                  onClick={() => setOpened(null)}
                >
                  关闭
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default LifeView
