import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  LIFE_CATEGORIES,
  LIFE_HERO,
  LIFE_MOMENTS,
  LIFE_RHYTHM,
  type LifeCategory,
  type LifeMoment,
} from '../data/life'
import ChannelHero from './ChannelHero'
import './ChannelViews.css'
import './About.css'

/**
 * 「生活」频道视图
 * 全幅楼顶首屏 + 编辑接触印样切片网格；带图切片可以放大，
 * 放大层锁滚动、Esc 关闭，低分辨率现场图始终保持中小尺寸。
 */
function LifeView() {
  const [category, setCategory] = useState<LifeCategory>('全部')
  const [opened, setOpened] = useState<LifeMoment | null>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  const items =
    category === '全部'
      ? LIFE_MOMENTS
      : LIFE_MOMENTS.filter((m) => m.category === category)

  // 放大层打开时锁定页面滚动，并统一支持 Esc 关闭
  useEffect(() => {
    if (!opened) {
      openerRef.current?.focus()
      openerRef.current = null
      return
    }
    const root = document.documentElement
    const prevOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setOpened(null)
      } else if (e.key === 'Tab') {
        const closeButton = closeRef.current
        if (!closeButton) return
        // The close button is currently the only tab stop in this dialog.
        e.preventDefault()
        closeButton.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      root.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [opened])

  return (
    <div style={{ '--space-hue': 'var(--hue-life)' } as CSSProperties}>
      <ChannelHero
        lines={LIFE_HERO.lines}
        lede={LIFE_HERO.lede}
        hueVar="--hue-life"
        hue2Var="--hue-cc"
        primaryLabel={LIFE_HERO.primaryLabel}
        primaryHref="#moments"
        secondaryLabel={LIFE_HERO.secondaryLabel}
        secondaryHref="#rhythm"
        visual="rooftop"
      />

      <section className="chapter" id="moments">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">切片</h2>
              <p className="space__intro">
                接触印样一样排开：街角、黑场、现场和桌面。点击任一帧看完整随记。
              </p>
            </div>

            <div className="space__filters" role="group" aria-label="按主题筛选切片">
              {LIFE_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`space__filter ${category === c ? 'space__filter--active' : ''}`}
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="moments">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`moment ${item.image ? 'moment--photo' : ''} ${item.id === 'live-crowd' ? 'moment--small-photo' : ''}`}
                style={{ '--tint': item.accentTint } as CSSProperties}
                onClick={(event) => {
                  openerRef.current = event.currentTarget
                  setOpened(item)
                }}
              >
                <div className="moment__frame">
                  {item.image ? (
                    <img
                      className={`moment__img ${item.id === 'live-crowd' ? 'moment__img--small' : ''}`}
                      src={item.image}
                      alt={item.title}
                      loading="lazy"
                    />
                  ) : (
                    <div className="moment__abstract" aria-hidden="true" />
                  )}

                  <div className="moment__film-overlay" aria-hidden="true">
                    <div className="moment__film-top">
                      <span>FRAME {item.frameNo}</span>
                      <span>{item.date}</span>
                    </div>
                    <span className="moment__horizon" />
                    <span className="moment__film-exif">{item.exif}</span>
                  </div>
                </div>

                <div className="moment__body">
                  <div className="moment__meta">
                    <span>{item.location}</span>
                    <span>{item.category}</span>
                  </div>
                  <h3 className="moment__title">{item.title}</h3>
                  <p className="moment__excerpt">{item.excerpt}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="chapter" id="rhythm">
        <div className="container chapter__grid">
          <h2 className="chapter__title text-sheen">日常</h2>

          <div>
            <dl className="about__facts" style={{ marginTop: 0 }}>
              {LIFE_RHYTHM.map((group) => (
                <div key={group.label} style={{ '--hue': `var(${group.hueVar})` } as CSSProperties}>
                  <dt>{group.label}</dt>
                  <dd className="about__tags">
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
          tabIndex={-1}
          onClick={() => setOpened(null)}
        >
          <div
            className="moment-modal__card"
            style={{ '--tint': opened.accentTint } as CSSProperties}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="moment-modal__media">
              {opened.image ? (
                <img
                  className={`moment-modal__img ${opened.id === 'live-crowd' ? 'moment-modal__img--small' : ''}`}
                  src={opened.image}
                  alt={opened.title}
                />
              ) : (
                <div className="moment__abstract moment__abstract--modal" aria-hidden="true" />
              )}

              <div className="moment__film-overlay" aria-hidden="true">
                <div className="moment__film-top">
                  <span>FRAME {opened.frameNo}</span>
                  <span>{opened.date}</span>
                </div>
                <span className="moment__horizon" />
                <span className="moment__film-exif">{opened.exif}</span>
              </div>
            </div>

            <div className="moment-modal__body">
              <div className="moment__meta">
                <span>
                  {opened.location} · {opened.date}
                </span>
                <span>{opened.exif}</span>
              </div>
              <h3 className="moment__title">{opened.title}</h3>
              <p className="moment__excerpt">{opened.excerpt}</p>
              <div className="moment-modal__foot">
                <button
                  ref={closeRef}
                  type="button"
                  className="btn btn--ghost"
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
