import { useState, type CSSProperties } from 'react'
import { useSiteContent } from './siteContentContext'
import ChannelHero from './ChannelHero'
import './ChannelViews.css'

type NoteFilter = '全部' | '笔记' | '书单'
const NOTE_FILTERS: NoteFilter[] = ['全部', '笔记', '书单']

/**
 * 「学习」频道视图
 * 包含主线轨道卡片与可展开要点的笔记/书单列表。
 */
function StudyView() {
  const { study } = useSiteContent()
  const [filter, setFilter] = useState<NoteFilter>('全部')
  // default：尚未交互时展开第一条；closed：用户显式收起；open：用户选中了某条。
  // 远端内容更新后若 open 指向的 id 已不存在，渲染期自然回落到第一条，不需要 effect setState。
  const [openState, setOpenState] = useState<
    { type: 'default' } | { type: 'closed' } | { type: 'open'; id: string }
  >({ type: 'default' })
  const openId =
    openState.type === 'closed'
      ? null
      : openState.type === 'open' && study.notes.some((note) => note.id === openState.id)
        ? openState.id
        : (study.notes[0]?.id ?? null)

  const notes =
    filter === '全部'
      ? study.notes
      : study.notes.filter((n) => n.kind === filter)

  return (
    <div style={{ '--space-hue': 'var(--hue-study)' } as CSSProperties}>
      <ChannelHero
        lines={study.hero.lines}
        lede={study.hero.lede}
        channel="study"
        primaryLabel={study.hero.primaryLabel}
        primaryHref="#tracks"
        secondaryLabel={study.hero.secondaryLabel}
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
            {study.tracks.map((track) => (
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
              const triggerId = `note-trigger-${note.id}`
              const panelId = `note-panel-${note.id}`
              return (
                <article
                  key={note.id}
                  className={`note ${isOpen ? 'note--open' : ''}`}
                >
                  {/* APG 手风琴：标题层级挂在 h3 上，触发器内只放 phrasing content */}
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
                          <span className="note__kind">{note.kind}</span> · {note.topic}
                        </span>
                        <span>
                          {note.date} · {isOpen ? '收起' : '展开要点'}
                        </span>
                      </span>
                      <span className="note__title">{note.title}</span>
                      <span className="note__summary">{note.summary}</span>
                    </button>
                  </h3>

                  {/* 收起时只挂 hidden="until-found"：正文留在 DOM 里，支持它的浏览器
                      仍能页内查找到折叠要点。React 的 hidden prop 只接受布尔值，属性只能自己写 */}
                  <div
                    id={panelId}
                    className="note__body"
                    ref={(el) => {
                      if (!el) return
                      if (isOpen) el.removeAttribute('hidden')
                      else el.setAttribute('hidden', 'until-found')
                    }}
                  >
                    <ul className="note__list">
                      {note.takeaways.map((point, i) => (
                        <li key={`${note.id}-${i}`}>{point}</li>
                      ))}
                    </ul>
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
