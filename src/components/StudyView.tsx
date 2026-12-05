import { useMemo, useState, type CSSProperties } from 'react'
import { useSiteContent } from './siteContentContext'
import ChannelHero from './ChannelHero'
import './ChannelViews.css'

/**
 * 「学习」频道视图
 * 包含主线轨道卡片与可展开要点的笔记/书单列表；筛选标签按当前发布条目自动生成。
 */
function StudyView() {
  const { study } = useSiteContent()
  const [filter, setFilter] = useState<string>('全部')
  const [openState, setOpenState] = useState<
    { type: 'default' } | { type: 'closed' } | { type: 'open'; id: string }
  >({ type: 'default' })

  const noteFilters = useMemo(() => {
    const unique = Array.from(
      new Set(study.notes.map((n) => n.kind?.trim()).filter((k): k is string => Boolean(k))),
    )
    return ['全部', ...unique]
  }, [study.notes])

  const activeFilter = noteFilters.includes(filter) ? filter : '全部'
  const notes =
    activeFilter === '全部'
      ? study.notes
      : study.notes.filter((n) => n.kind?.trim() === activeFilter)

  const openId =
    openState.type === 'closed'
      ? null
      : openState.type === 'open' && study.notes.some((note) => note.id === openState.id)
        ? openState.id
        : (study.notes[0]?.id ?? null)

  return (
    <div style={{ '--space-hue': 'var(--hue-study)' } as CSSProperties}>
      <ChannelHero
        kicker={study.hero.kicker}
        lines={study.hero.lines}
        lede={study.hero.lede}
        channel="study"
        bgImage={study.hero.bgImage}
        bgAlt={study.hero.bgAlt}
        primaryLabel={study.hero.primaryLabel}
        primaryHref="#tracks"
        secondaryLabel={study.hero.secondaryLabel}
        secondaryHref="#notes"
      />

      <section className="chapter" id="tracks">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">{study.hero.sectionTitle1 || '主线'}</h2>
              {(study.hero.sectionIntro1 ?? '') !== '' && (
                <p className="space__intro">{study.hero.sectionIntro1}</p>
              )}
            </div>
          </div>

          <div className="tracks">
            {study.tracks.map((track, idx) => (
              <article
                key={track.id}
                className="track"
                style={{ '--track-hue': `var(${track.hueVar || '--hue-study'})` } as CSSProperties}
              >
                <div className="track__top">
                  <span className="track__num">{track.num || String(idx + 1).padStart(2, '0')}</span>
                  {track.status && <span className="track__status">{track.status}</span>}
                </div>
                <h3 className="track__title">{track.title}</h3>
                <p className="track__summary">{track.summary}</p>
                {track.topics.length > 0 && (
                  <div className="track__tags">
                    {track.topics.map((t) => (
                      <span className="track__tag" key={t}>
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="chapter" id="notes">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">{study.hero.sectionTitle2 || '笔记与书单'}</h2>
              {(study.hero.sectionIntro2 ?? '') !== '' && (
                <p className="space__intro">{study.hero.sectionIntro2}</p>
              )}
            </div>

            {noteFilters.length > 1 && (
              <div className="space__filters" role="group" aria-label="筛选笔记或书单">
                {noteFilters.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`space__filter ${activeFilter === f ? 'space__filter--active' : ''}`}
                    aria-pressed={activeFilter === f}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="notes">
            {notes.map((note) => {
              const isOpen = openId === note.id
              const triggerId = `note-trigger-${note.id}`
              const panelId = `note-panel-${note.id}`
              return (
                <article
                  key={note.id}
                  className={`note ${isOpen ? 'note--open' : ''}`}
                >
                  <h3 className="note__heading">
                    <button
                      type="button"
                      id={triggerId}
                      className="note__trigger"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenState(isOpen ? { type: 'closed' } : { type: 'open', id: note.id })}
                    >
                      <span className="note__meta">
                        <span>
                          {note.kind && <span className="note__kind">{note.kind}</span>}
                          {note.kind && note.topic ? ' · ' : ''}
                          {note.topic || ''}
                        </span>
                        <span>
                          {note.date ? `${note.date} · ` : ''}
                          {isOpen ? '收起' : '展开要点'}
                        </span>
                      </span>
                      <span className="note__title">{note.title}</span>
                      <span className="note__summary">{note.summary}</span>
                    </button>
                  </h3>

                  <div
                    id={panelId}
                    className="note__body"
                    ref={(el) => {
                      if (!el) return
                      if (isOpen) el.removeAttribute('hidden')
                      else el.setAttribute('hidden', 'until-found')
                    }}
                  >
                    {note.takeaways.length > 0 && (
                      <ul className="note__list">
                        {note.takeaways.map((point, i) => (
                          <li key={`${note.id}-${i}`}>{point}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>
    </div>
  )
}

export default StudyView
