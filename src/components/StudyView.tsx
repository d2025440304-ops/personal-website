import { useState, type CSSProperties } from 'react'
import { STUDY_HERO, STUDY_NOTES, STUDY_TRACKS } from '../data/study'
import ChannelHero from './ChannelHero'
import './ChannelViews.css'

type NoteFilter = '全部' | '笔记' | '书单'
const NOTE_FILTERS: NoteFilter[] = ['全部', '笔记', '书单']

/**
 * 「学习」频道视图
 * 包含主线轨道卡片与可展开要点的笔记/书单列表。
 */
function StudyView() {
  const [filter, setFilter] = useState<NoteFilter>('全部')
  const [openId, setOpenId] = useState<string | null>(STUDY_NOTES[0]?.id ?? null)

  const notes =
    filter === '全部'
      ? STUDY_NOTES
      : STUDY_NOTES.filter((n) => n.kind === filter)

  return (
    <div style={{ '--space-hue': 'var(--hue-study)' } as CSSProperties}>
      <ChannelHero
        lines={STUDY_HERO.lines}
        lede={STUDY_HERO.lede}
        hueVar="--hue-study"
        hue2Var="--hue-cc"
        primaryLabel={STUDY_HERO.primaryLabel}
        primaryHref="#tracks"
        secondaryLabel={STUDY_HERO.secondaryLabel}
        secondaryHref="#notes"
      />

      <section className="chapter" id="tracks">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">主线</h2>
              <p className="space__intro">
                长期推进的三条技术学习脉络，边读源码边写最小验证程序。
              </p>
            </div>
          </div>

          <div className="tracks">
            {STUDY_TRACKS.map((track) => (
              <article
                key={track.id}
                className="track"
                style={{ '--track-hue': `var(${track.hueVar})` } as CSSProperties}
              >
                <div className="track__top">
                  <span className="track__num">{track.num}</span>
                  <span className="track__status">{track.status}</span>
                </div>
                <h3 className="track__title">{track.title}</h3>
                <p className="track__summary">{track.summary}</p>
                <div
                  className="track__bar"
                  role="progressbar"
                  aria-label={`当前推进度 ${track.progress}%`}
                  aria-valuenow={track.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span style={{ width: `${track.progress}%` }} />
                </div>
                <div className="track__tags">
                  {track.topics.map((t) => (
                    <span className="track__tag" key={t}>
                      {t}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="chapter" id="notes">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">笔记与书单</h2>
              <p className="space__intro">
                点击任意一条展开核心结论。
              </p>
            </div>

            <div className="space__filters" role="group" aria-label="筛选笔记或书单">
              {NOTE_FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`space__filter ${filter === f ? 'space__filter--active' : ''}`}
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="notes">
            {notes.map((note) => {
              const isOpen = openId === note.id
              return (
                <article
                  key={note.id}
                  className={`note ${isOpen ? 'note--open' : ''}`}
                >
                  <button
                    type="button"
                    className="note__trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? null : note.id)}
                  >
                    <div className="note__meta">
                      <span>
                        <span className="note__kind">{note.kind}</span> · {note.topic}
                      </span>
                      <span>
                        {note.date} · {isOpen ? '收起' : '展开要点'}
                      </span>
                    </div>
                    <h3 className="note__title">{note.title}</h3>
                    <p className="note__summary">{note.summary}</p>
                  </button>

                  {isOpen && (
                    <div className="note__body">
                      <ul className="note__list">
                        {note.takeaways.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    </div>
                  )}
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
