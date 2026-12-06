import { useMemo, useState, type CSSProperties } from 'react'
import { useSiteContent } from './siteContentContext'
import { patchStringArrayAt, useInlineEdit, type InlineTarget } from './inlineEditContext'
import { EditableText, InlineAddButton, InlineInspectButton } from './InlineEditable'
import ChannelHero from './ChannelHero'
import './ChannelViews.css'

const STUDY_HERO_TARGET: InlineTarget = { kind: 'singleton', channel: 'study', type: 'hero' }

/**
 * 「学习」频道视图
 * 包含主线轨道卡片与可展开要点的笔记/书单列表；后台画布模式下全部文案支持原地改写与快建。
 */
function StudyView() {
  const { study } = useSiteContent()
  const inline = useInlineEdit()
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
              <h2 className="chapter__title text-sheen">
                <EditableText target={STUDY_HERO_TARGET} label="主线标题" field="sectionTitle1" value={study.hero.sectionTitle1 || '主线'} />
                <InlineAddButton channel="study" type="study_track" label="新增主线" />
              </h2>
              {((study.hero.sectionIntro1 ?? '') !== '' || inline) && (
                <p className="space__intro">
                  <EditableText
                    target={STUDY_HERO_TARGET}
                    label="主线导语"
                    field="sectionIntro1"
                    multiline
                    value={study.hero.sectionIntro1 ?? ''}
                    placeholder="点击补充主线说明（可选）"
                  />
                </p>
              )}
            </div>
          </div>

          <div className="tracks">
            {study.tracks.map((track, idx) => {
              const trackTarget: InlineTarget = { kind: 'slug', channel: 'study', type: 'study_track', slug: track.id }
              return (
                <article
                  key={track.id}
                  className="track"
                  style={{ '--track-hue': `var(${track.hueVar || '--hue-study'})` } as CSSProperties}
                >
                  <div className="track__top">
                    <span className="track__num">{track.num || String(idx + 1).padStart(2, '0')}</span>
                    {(track.status || inline) && (
                      <span className="track__status">
                        <EditableText target={trackTarget} label="主线状态" field="status" value={track.status ?? ''} placeholder="状态" />
                      </span>
                    )}
                    <InlineInspectButton target={trackTarget} label="标签 / 删除" />
                  </div>
                  <h3 className="track__title">
                    <EditableText target={trackTarget} label="主线名称" field="title" value={track.title} />
                  </h3>
                  <p className="track__summary">
                    <EditableText target={trackTarget} label="主线说明" field="summary" multiline value={track.summary} />
                  </p>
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
              )
            })}
          </div>
        </div>
      </section>

      <section className="chapter" id="notes">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">
                <EditableText target={STUDY_HERO_TARGET} label="笔记板块标题" field="sectionTitle2" value={study.hero.sectionTitle2 || '笔记与书单'} />
                <InlineAddButton channel="study" type="study_note" label="写条笔记" />
              </h2>
              {((study.hero.sectionIntro2 ?? '') !== '' || inline) && (
                <p className="space__intro">
                  <EditableText
                    target={STUDY_HERO_TARGET}
                    label="笔记板块导语"
                    field="sectionIntro2"
                    multiline
                    value={study.hero.sectionIntro2 ?? ''}
                    placeholder="点击补充导语（可选）"
                  />
                </p>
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
              const noteTarget: InlineTarget = { kind: 'slug', channel: 'study', type: 'study_note', slug: note.id }

              const headerContent = (
                <>
                  <span className="note__meta">
                    <span>
                      {(note.kind || inline) && (
                        <span className="note__kind">
                          <EditableText target={noteTarget} label="笔记分类" field="kind" value={note.kind ?? ''} placeholder="分类" />
                        </span>
                      )}
                      {(note.kind || inline) && (note.topic || inline) ? ' · ' : ''}
                      <EditableText target={noteTarget} label="主题标签" field="topic" value={note.topic ?? ''} placeholder="主题" />
                    </span>
                    <span>
                      <EditableText target={noteTarget} label="日期" field="date" value={note.date ?? ''} placeholder="日期" />
                      {inline ? (
                        <>
                          <button
                            type="button"
                            className="ie-pill ie-inspect-btn"
                            onClick={() => setOpenState(isOpen ? { type: 'closed' } : { type: 'open', id: note.id })}
                          >
                            {isOpen ? '收起要点' : '展开要点'}
                          </button>
                          <InlineInspectButton target={noteTarget} label="属性 / 删除" />
                        </>
                      ) : (
                        <>
                          {note.date ? ' · ' : ''}
                          {isOpen ? '收起' : '展开要点'}
                        </>
                      )}
                    </span>
                  </span>
                  <span className="note__title">
                    <EditableText target={noteTarget} label="笔记标题" field="title" value={note.title} />
                  </span>
                  <span className="note__summary">
                    <EditableText target={noteTarget} label="笔记摘要" field="summary" multiline value={note.summary} />
                  </span>
                </>
              )

              return (
                <article key={note.id} className={`note ${isOpen ? 'note--open' : ''}`}>
                  <h3 className="note__heading">
                    {inline ? (
                      <div id={triggerId} className="note__trigger">
                        {headerContent}
                      </div>
                    ) : (
                      <button
                        type="button"
                        id={triggerId}
                        className="note__trigger"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setOpenState(isOpen ? { type: 'closed' } : { type: 'open', id: note.id })}
                      >
                        {headerContent}
                      </button>
                    )}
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
                          <li key={`${note.id}-${i}`}>
                            <EditableText
                              target={noteTarget}
                              label={`要点 ${i + 1}`}
                              multiline
                              value={point}
                              applyValue={patchStringArrayAt('takeaways', i)}
                            />
                          </li>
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
