import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { type LifeCategory, type LifeMoment } from '../data/life'
import { safeImageSrc } from '../security/url'
import { useSiteContent } from './siteContentContext'
import { useInlineEdit, type InlineTarget } from './inlineEditContext'
import { EditableImageTrigger, EditableText, InlineAddButton, InlineInspectButton } from './InlineEditable'
import ChannelHero from './ChannelHero'
import './ChannelViews.css'
import './About.css'

const LIFE_HERO_TARGET: InlineTarget = { kind: 'singleton', channel: 'life', type: 'hero' }

/**
 * 「生活」频道视图
 * 包含暗室胶片风格/自定义首屏、按实际内容自动生成的主题筛选、切片网格与日常坐标；
 * 后台画布模式下卡片文字、分类和照片均支持直接在页面上点选编辑与拖拽上传。
 */
function LifeView() {
  const { life } = useSiteContent()
  const inline = useInlineEdit()
  const [category, setCategory] = useState<LifeCategory>('全部')
  const [opened, setOpened] = useState<LifeMoment | null>(null)
  const openedImage = safeImageSrc(opened?.image)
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
              <h2 className="chapter__title text-sheen">
                <EditableText target={LIFE_HERO_TARGET} label="切片板块标题" field="sectionTitle1" value={life.hero.sectionTitle1 || '切片'} />
                <InlineAddButton channel="life" type="life_moment" label="记一条切片" />
              </h2>
              {((life.hero.sectionIntro1 ?? '') !== '' || inline) && (
                <p className="space__intro">
                  <EditableText
                    target={LIFE_HERO_TARGET}
                    label="切片板块导语"
                    field="sectionIntro1"
                    multiline
                    value={life.hero.sectionIntro1 ?? ''}
                    placeholder="点击补充导语（可选）"
                  />
                </p>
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
              const image = safeImageSrc(item.image)
              const momentTarget: InlineTarget = { kind: 'slug', channel: 'life', type: 'life_moment', slug: item.id }
              const frameContent = (
                <div className="moment__frame" style={inline ? { position: 'relative' } : undefined}>
                  {image ? (
                    <img className="moment__img" src={image} alt="" loading="lazy" />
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
                  <EditableImageTrigger
                    target={momentTarget}
                    imageField="image"
                    label="切片照片"
                    hasCustomImage={Boolean(image)}
                    mode="overlay"
                  />
                </div>
              )

              if (inline) {
                return (
                  <article
                    key={item.id}
                    className="moment ie-card-wrap"
                    style={{ '--tint': tint } as CSSProperties}
                  >
                    {frameContent}
                    <div className="moment__body">
                      <div className="ie-card-toolbar">
                        <button type="button" className="ie-pill" onClick={() => setOpened(item)}>
                          预览弹窗
                        </button>
                        <InlineInspectButton target={momentTarget} label="EXIF / 删除" />
                      </div>
                      <div className="moment__meta">
                        <span>
                          <EditableText target={momentTarget} label="地点" field="location" value={item.location ?? ''} placeholder="地点" />
                        </span>
                        <span>
                          <EditableText target={momentTarget} label="分类" field="category" value={item.category ?? ''} placeholder="分类" />
                        </span>
                      </div>
                      <h3 className="moment__title">
                        <EditableText target={momentTarget} label="切片标题" field="title" value={item.title} />
                      </h3>
                      <p className="moment__excerpt">
                        <EditableText target={momentTarget} label="切片文字" field="excerpt" multiline value={item.excerpt} />
                      </p>
                    </div>
                  </article>
                )
              }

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
                  {frameContent}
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
            <h2 className="chapter__title text-sheen">
              <EditableText target={LIFE_HERO_TARGET} label="日常板块标题" field="sectionTitle2" value={life.hero.sectionTitle2 || '日常'} />
            </h2>
            {(life.hero.sectionIntro2 || inline) && (
              <p className="space__intro">
                <EditableText
                  target={LIFE_HERO_TARGET}
                  label="日常板块导语"
                  field="sectionIntro2"
                  multiline
                  value={life.hero.sectionIntro2 ?? ''}
                  placeholder="点击补充导语（可选）"
                />
              </p>
            )}
            <InlineAddButton channel="life" type="life_rhythm" label="新增标签组" />
          </div>

          <div>
            <dl className="about__facts" style={{ marginTop: 0 }}>
              {life.rhythm.map((group, gIdx) => {
                const rhythmTarget: InlineTarget = { kind: 'index', channel: 'life', type: 'life_rhythm', index: gIdx }
                return (
                  <div key={`${gIdx}-${group.label}`}>
                    <dt>
                      <EditableText target={rhythmTarget} label="分组名称" field="label" value={group.label} />
                      <InlineInspectButton target={rhythmTarget} label="编辑标签 / 删除" />
                    </dt>
                    <dd className="about__tags" style={{ '--hue': `var(${group.hueVar || '--hue-life'})` } as CSSProperties}>
                      {group.tags.map((tag) => (
                        <span className="about__tag" key={tag}>
                          {tag}
                        </span>
                      ))}
                    </dd>
                  </div>
                )
              })}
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
              {openedImage ? (
                <img className="moment__img" src={openedImage} alt="" />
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
