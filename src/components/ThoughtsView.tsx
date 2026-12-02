import { useState, type CSSProperties } from 'react'
import {
  THOUGHTS_ESSAYS,
  THOUGHTS_FRAGMENTS,
  THOUGHTS_HERO,
  THOUGHTS_TOPICS,
  type ThoughtsTopic,
} from '../data/thoughts'
import ChannelHero from './ChannelHero'
import './ChannelViews.css'

/**
 * 「感悟」频道视图
 * 包含可展开长文的随笔札记，以及暗场宋体句摘卡片。
 */
function ThoughtsView() {
  const [topic, setTopic] = useState<ThoughtsTopic>('全部')
  const [openId, setOpenId] = useState<string | null>(THOUGHTS_ESSAYS[0]?.id ?? null)

  const essays =
    topic === '全部'
      ? THOUGHTS_ESSAYS
      : THOUGHTS_ESSAYS.filter((e) => e.topic === topic)

  return (
    <div style={{ '--space-hue': 'var(--hue-thoughts)' } as CSSProperties}>
      <ChannelHero
        lines={THOUGHTS_HERO.lines}
        lede={THOUGHTS_HERO.lede}
        hueVar="--hue-thoughts"
        hue2Var="--hue-qt"
        primaryLabel={THOUGHTS_HERO.primaryLabel}
        primaryHref="#essays"
        secondaryLabel={THOUGHTS_HERO.secondaryLabel}
        secondaryHref="#fragments"
        art="/images/asen-doves.webp"
        artWidth={506}
        artHeight={508}
        mark="THOUGHTS / WHITEOUT"
        artPosition="center"
        artMode="emblem"
      />

      <section className="chapter" id="essays">
        <div className="container">
          <div className="space__head">
            <div>
              <h2 className="chapter__title text-sheen">札记</h2>
              <p className="space__intro">
                这些文字更像校准记录：当时怎么判断，后来哪里需要修正。点开任意一篇可以读完。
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
              return (
                <article
                  key={essay.id}
                  className={`essay ${isOpen ? 'essay--open' : ''}`}
                >
                  <button
                    type="button"
                    className="essay__trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? null : essay.id)}
                  >
                    <div className="essay__top">
                      <span>
                        {essay.num} · {essay.topic}
                      </span>
                      <span>
                        {essay.date} · {isOpen ? '收起' : '展开全文'}
                      </span>
                    </div>
                    <h3 className="essay__title">{essay.title}</h3>
                    <p className="essay__lead">{essay.lead}</p>
                  </button>

                  {isOpen && (
                    <div className="essay__full">
                      {essay.paragraphs.map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </div>
                  )}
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
                零散时刻记下的短句；它们不是结论，只是后来修改长文时还会回头看的线索。
              </p>
            </div>
          </div>

          <div className="fragments">
            {THOUGHTS_FRAGMENTS.map((frag) => (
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
