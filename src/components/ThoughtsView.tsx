import { useState, type CSSProperties } from 'react'
import { THOUGHTS_TOPICS, type ThoughtsTopic } from '../data/thoughts'
import { useSiteContent } from './siteContentContext'
import ChannelHero from './ChannelHero'
import './ChannelViews.css'

/**
 * 「感悟」频道视图
 * 包含可展开长文的随笔札记，以及暗场宋体句摘卡片。
 */
function ThoughtsView() {
  const { thoughts } = useSiteContent()
  const [topic, setTopic] = useState<ThoughtsTopic>('全部')
  // default：尚未交互时展开第一篇；closed：用户显式收起；open：用户选中了某篇。
  // 远端内容更新后若 open 指向的 id 已不存在，渲染期自然回落到第一篇，不需要 effect setState。
  const [openState, setOpenState] = useState<
    { type: 'default' } | { type: 'closed' } | { type: 'open'; id: string }
  >({ type: 'default' })
  const openId =
    openState.type === 'closed'
      ? null
      : openState.type === 'open' && thoughts.essays.some((essay) => essay.id === openState.id)
        ? openState.id
        : (thoughts.essays[0]?.id ?? null)

  const essays =
    topic === '全部'
      ? thoughts.essays
      : thoughts.essays.filter((e) => e.topic === topic)

  return (
    <div style={{ '--space-hue': 'var(--hue-thoughts)' } as CSSProperties}>
      <ChannelHero
        lines={thoughts.hero.lines}
        lede={thoughts.hero.lede}
        channel="thoughts"
        primaryLabel={thoughts.hero.primaryLabel}
        primaryHref="#essays"
        secondaryLabel={thoughts.hero.secondaryLabel}
        secondaryHref="#fragments"
      />

      <section className="chapter" id="essays">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">札记</h2>
              <p className="space__intro">
                写给自己看的判断与复盘，点开任意一篇可以读完。
              </p>
            </div>

            <div className="space__filters" role="group" aria-label="按主题筛选札记">
              {THOUGHTS_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`space__filter ${topic === t ? 'space__filter--active' : ''}`}
                  aria-pressed={topic === t}
                  onClick={() => setTopic(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="essays">
            {essays.map((essay) => {
              const isOpen = openId === essay.id
              const triggerId = `essay-trigger-${essay.id}`
              const panelId = `essay-panel-${essay.id}`
              return (
                <article
                  key={essay.id}
                  className={`essay ${isOpen ? 'essay--open' : ''}`}
                >
                  {/* APG 手风琴：标题层级挂在 h3 上，触发器内只放 phrasing content */}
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
                        <span>
                          {essay.num} · {essay.topic}
                        </span>
                        <span>
                          {essay.date} · {isOpen ? '收起' : '展开全文'}
                        </span>
                      </span>
                      <span className="essay__title">{essay.title}</span>
                      <span className="essay__lead">{essay.lead}</span>
                    </button>
                  </h3>

                  {/* 收起时只挂 hidden="until-found"：正文留在 DOM 里，支持它的浏览器
                      仍能页内查找到折叠全文。React 的 hidden prop 只接受布尔值，属性只能自己写 */}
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
              <h2 className="chapter__title text-sheen">句摘</h2>
              <p className="space__intro">
                零碎时刻记下的短句，按时间和场景留在这里。
              </p>
            </div>
          </div>

          <div className="fragments">
            {thoughts.fragments.map((frag) => (
              <figure key={frag.id} className="fragment">
                <blockquote className="fragment__quote">「{frag.quote}」</blockquote>
                <figcaption className="fragment__foot">
                  {frag.date} · {frag.context}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

export default ThoughtsView
