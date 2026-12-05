import { useMemo, useState, type CSSProperties } from 'react'
import { type ThoughtsTopic } from '../data/thoughts'
import { useSiteContent } from './siteContentContext'
import ChannelHero from './ChannelHero'
import './ChannelViews.css'

/**
 * 「感悟」频道视图
 * 包含可展开长文的随笔札记，以及暗场宋体句摘卡片；主题筛选按实际文章动态生成。
 */
function ThoughtsView() {
  const { thoughts } = useSiteContent()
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
              <h2 className="chapter__title text-sheen">{thoughts.hero.sectionTitle1 || '札记'}</h2>
              {(thoughts.hero.sectionIntro1 ?? '') !== '' && (
                <p className="space__intro">{thoughts.hero.sectionIntro1}</p>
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
              const numLabel = essay.num || String(idx + 1).padStart(2, '0')
              const metaLeft = [numLabel, essay.topic].filter(Boolean).join(' · ')
              return (
                <article
                  key={essay.id}
                  className={`essay ${isOpen ? 'essay--open' : ''}`}
                >
                  <h3 className="essay__heading">
                    <button
                      type="button"
                      id={triggerId}
                      className="essay__trigger"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenState(isOpen ? { type: 'closed' } : { type: 'open', id: essay.id })}
                    >
                      <span className="essay__top">
                        <span>{metaLeft}</span>
                        <span>
                          {essay.date ? `${essay.date} · ` : ''}
                          {isOpen ? '收起' : '展开全文'}
                        </span>
                      </span>
                      <span className="essay__title">{essay.title}</span>
                      <span className="essay__lead">{essay.lead}</span>
                    </button>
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
                      <p key={`${essay.id}-${i}`}>{p}</p>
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
              <h2 className="chapter__title text-sheen">{thoughts.hero.sectionTitle2 || '句摘'}</h2>
              {(thoughts.hero.sectionIntro2 ?? '') !== '' && (
                <p className="space__intro">{thoughts.hero.sectionIntro2}</p>
              )}
            </div>
          </div>

          <div className="fragments">
            {thoughts.fragments.map((frag) => {
              const foot = [frag.date, frag.context].filter(Boolean).join(' · ')
              return (
                <figure key={frag.id} className="fragment">
                  <blockquote className="fragment__quote">「{frag.quote}」</blockquote>
                  {foot && <figcaption className="fragment__foot">{foot}</figcaption>}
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
