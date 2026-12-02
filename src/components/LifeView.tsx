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
 * 包含暗室胶片风格首屏、可按类别筛选与放大查看的胶片切片网格，以及日常坐标胶囊区。
 */
function LifeView() {
  const [category, setCategory] = useState<LifeCategory>('全部')
  const [opened, setOpened] = useState<LifeMoment | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  const items =
    category === '全部'
      ? LIFE_MOMENTS
      : LIFE_MOMENTS.filter((m) => m.category === category)

  // 放大查看的模态契约：锁背景滚动、焦点移入、Tab 不逃逸、Esc 关闭、关闭后焦点归还原卡片
  useEffect(() => {
    if (!opened) return
    const root = document.documentElement
    const prevOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpened(null)
      // 模态内只有「关闭」一个控件：Tab 留在模态里，不让焦点逃到遮罩下的背景
      if (e.key === 'Tab') e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      root.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      triggerRef.current?.focus()
      triggerRef.current = null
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
      />

      <section className="chapter" id="moments">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">切片</h2>
              <p className="space__intro">
                留给光线与散步的胶片格，点击任一张可放大看完整随记与拍摄参数。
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
                className="moment"
                style={{ '--tint': item.accentTint } as CSSProperties}
                onClick={(e) => {
                  triggerRef.current = e.currentTarget
                  setOpened(item)
                }}
              >
                <div className="moment__frame">
                  {item.image ? (
                    <img className="moment__img" src={item.image} alt={item.title} loading="lazy" />
                  ) : (
                    <div className="moment__film-overlay" aria-hidden="true">
                      <div className="moment__film-top">
                        <span>FRAME {item.frameNo}</span>
                        <span>{item.date}</span>
                      </div>
                      <span className="moment__horizon" />
                      <span className="moment__film-exif">{item.exif}</span>
                    </div>
                  )}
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
                <div key={group.label}>
                  <dt>{group.label}</dt>
                  <dd className="about__tags" style={{ '--hue': `var(${group.hueVar})` } as CSSProperties}>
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
            style={{ '--tint': opened.accentTint } as CSSProperties}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="moment__frame">
              {opened.image ? (
                <img className="moment__img" src={opened.image} alt={opened.title} />
              ) : (
                <div className="moment__film-overlay" aria-hidden="true">
                  <div className="moment__film-top">
                    <span>FRAME {opened.frameNo}</span>
                    <span>{opened.date}</span>
                  </div>
                  <span className="moment__horizon" />
                  <span className="moment__film-exif">{opened.exif}</span>
                </div>
              )}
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
