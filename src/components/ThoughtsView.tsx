import { useMemo, useState, type CSSProperties } from 'react'
import { type ThoughtsTopic } from '../data/thoughts'
import { useSiteContent } from './siteContentContext'
import { patchStringArrayAt, useInlineEdit, type InlineTarget } from './inlineEditContext'
import { EditableText, InlineAddButton, InlineInspectButton } from './InlineEditable'
import ChannelHero from './ChannelHero'
import './ChannelViews.css'

const THOUGHTS_HERO_TARGET: InlineTarget = { kind: 'singleton', channel: 'thoughts', type: 'hero' }

/**
 * 「感悟」频道视图
 * 包含可展开长文的随笔札记与暗场宋体句摘；后台画布模式下点击标题/正文/句摘即可就地改写或快记一句。
 */
function ThoughtsView() {
  const { thoughts } = useSiteContent()
  const inline = useInlineEdit()
  const [topic, setTopic] = useState<ThoughtsTopic>('全部')
  const [openState, setOpenState] = useState<
    { type: 'default' } | { type: 'closed' } | { type: 'open'; id: string }
  >({ type: 'default' })

  const topics = useMemo(() => {
    const unique = Array.from(
      new Set(thoughts.essays.map((e) => e.topic?.trim()).filter((t): t is string => Boolean(t))),
    )
    return ['全部', ...unique]
  }, [thoughts.essays])

  const activeTopic = topics.includes(topic) ? topic : '全部'
  const essays =
    activeTopic === '全部'
      ? thoughts.essays
      : thoughts.essays.filter((e) => e.topic?.trim() === activeTopic)

  const openId =
    openState.type === 'closed'
      ? null
      : openState.type === 'open' && thoughts.essays.some((essay) => essay.id === openState.id)
        ? openState.id
        : (thoughts.essays[0]?.id ?? null)

  return (
    <div style={{ '--space-hue': 'var(--hue-thoughts)' } as CSSProperties}>
      <ChannelHero
        kicker={thoughts.hero.kicker}
        lines={thoughts.hero.lines}
        lede={thoughts.hero.lede}
        channel="thoughts"
        bgImage={thoughts.hero.bgImage}
        bgAlt={thoughts.hero.bgAlt}
        primaryLabel={thoughts.hero.primaryLabel}
        primaryHref="#essays"
        secondaryLabel={thoughts.hero.secondaryLabel}
        secondaryHref="#fragments"
      />

      <section className="chapter" id="essays">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">
                <EditableText target={THOUGHTS_HERO_TARGET} label="札记板块标题" field="sectionTitle1" value={thoughts.hero.sectionTitle1 || '札记'} />
                <InlineAddButton channel="thoughts" type="thought_essay" label="写篇札记" />
              </h2>
              {((thoughts.hero.sectionIntro1 ?? '') !== '' || inline) && (
                <p className="space__intro">
                  <EditableText
                    target={THOUGHTS_HERO_TARGET}
                    label="札记板块导语"
                    field="sectionIntro1"
                    multiline
                    value={thoughts.hero.sectionIntro1 ?? ''}
                    placeholder="点击补充导语（可选）"
                  />
                </p>
              )}
            </div>

            {topics.length > 1 && (
              <div className="space__filters" role="group" aria-label="按主题筛选札记">
                {topics.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`space__filter ${activeTopic === t ? 'space__filter--active' : ''}`}
                    aria-pressed={activeTopic === t}
                    onClick={() => setTopic(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="essays">
            {essays.map((essay, idx) => {
              const isOpen = openId === essay.id
              const triggerId = `essay-trigger-${essay.id}`
              const panelId = `essay-panel-${essay.id}`
              const essayTarget: InlineTarget = { kind: 'slug', channel: 'thoughts', type: 'thought_essay', slug: essay.id }
              const numLabel = essay.num || String(idx + 1).padStart(2, '0')
              const metaLeft = [numLabel, essay.topic].filter(Boolean).join(' · ')

              const headerContent = (
                <>
                  <span className="essay__top">
                    <span>
                      {inline ? (
                        <>
                          {numLabel} ·{' '}
                          <EditableText target={essayTarget} label="札记主题" field="topic" value={essay.topic ?? ''} placeholder="主题" />
                        </>
                      ) : (
                        metaLeft
                      )}
                    </span>
                    <span>
                      {inline ? (
                        <>
                          <EditableText target={essayTarget} label="札记日期" field="date" value={essay.date ?? ''} placeholder="日期" />
                          <button
                            type="button"
                            className="ie-pill ie-inspect-btn"
                            onClick={() => setOpenState(isOpen ? { type: 'closed' } : { type: 'open', id: essay.id })}
                          >
                            {isOpen ? '收起全文' : '展开全文'}
                          </button>
                          <InlineInspectButton target={essayTarget} label="属性 / 删除" />
                        </>
                      ) : (
                        <>
                          {essay.date ? `${essay.date} · ` : ''}
                          {isOpen ? '收起' : '展开全文'}
                        </>
                      )}
                    </span>
                  </span>
                  <span className="essay__title">
                    <EditableText target={essayTarget} label="札记标题" field="title" value={essay.title} />
                  </span>
                  <span className="essay__lead">
                    <EditableText target={essayTarget} label="札记引子" field="lead" multiline value={essay.lead} />
                  </span>
                </>
              )

              return (
                <article key={essay.id} className={`essay ${isOpen ? 'essay--open' : ''}`}>
                  <h3 className="essay__heading">
                    {inline ? (
                      <div id={triggerId} className="essay__trigger">
                        {headerContent}
                      </div>
                    ) : (
                      <button
                        type="button"
                        id={triggerId}
                        className="essay__trigger"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setOpenState(isOpen ? { type: 'closed' } : { type: 'open', id: essay.id })}
                      >
                        {headerContent}
                      </button>
                    )}
                  </h3>

                  <div
                    id={panelId}
                    className="essay__full"
                    ref={(el) => {
                      if (!el) return
                      if (isOpen) el.removeAttribute('hidden')
                      else el.setAttribute('hidden', 'until-found')
                    }}
                  >
                    {essay.paragraphs.map((p, i) => (
                      <p key={`${essay.id}-${i}`}>
                        <EditableText
                          target={essayTarget}
                          label={`正文第 ${i + 1} 段`}
                          multiline
                          value={p}
                          applyValue={patchStringArrayAt('paragraphs', i)}
                        />
                      </p>
                    ))}
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      <section className="chapter" id="fragments">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">
                <EditableText target={THOUGHTS_HERO_TARGET} label="句摘板块标题" field="sectionTitle2" value={thoughts.hero.sectionTitle2 || '句摘'} />
                <InlineAddButton channel="thoughts" type="thought_fragment" label="记一句灵感" />
              </h2>
              {((thoughts.hero.sectionIntro2 ?? '') !== '' || inline) && (
                <p className="space__intro">
                  <EditableText
                    target={THOUGHTS_HERO_TARGET}
                    label="句摘板块导语"
                    field="sectionIntro2"
                    multiline
                    value={thoughts.hero.sectionIntro2 ?? ''}
                    placeholder="点击补充导语（可选）"
                  />
                </p>
              )}
            </div>
          </div>

          <div className="fragments">
            {thoughts.fragments.map((frag) => {
              const fragTarget: InlineTarget = { kind: 'slug', channel: 'thoughts', type: 'thought_fragment', slug: frag.id }
              const foot = [frag.date, frag.context].filter(Boolean).join(' · ')
              return (
                <figure key={frag.id} className="fragment ie-card-wrap">
                  <InlineInspectButton target={fragTarget} label="属性 / 删除" className="ie-fragment-inspect" />
                  <blockquote className="fragment__quote">
                    <EditableText target={fragTarget} label="句摘正文" field="quote" multiline value={frag.quote}>
                      「{frag.quote}」
                    </EditableText>
                  </blockquote>
                  {(foot || inline) && (
                    <figcaption className="fragment__foot">
                      {inline ? (
                        <>
                          <EditableText target={fragTarget} label="日期" field="date" value={frag.date ?? ''} placeholder="日期" />
                          {' · '}
                          <EditableText target={fragTarget} label="场景/出处" field="context" value={frag.context ?? ''} placeholder="随手记" />
                        </>
                      ) : (
                        foot
                      )}
                    </figcaption>
                  )}
                </figure>
              )
            })}
          </div>
        </div>
      </section>
    </div>
  )
}

export default ThoughtsView
