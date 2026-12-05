import type { CSSProperties } from 'react'
import { useSiteContent } from './siteContentContext'
import './About.css'

/**
 * 关于板块
 * 里程碑卡片与技术栈标签从 SiteContent 读取，支持后台随时调整。
 */
function About() {
  const { tech } = useSiteContent()
  const about = tech.about

  return (
    <section className="chapter" id="about">
      <div className="container chapter__grid">
        <div>
          <h2 className="chapter__title text-sheen">{about.title}</h2>
          {about.lede && <p className="space__intro">{about.lede}</p>}
        </div>

        <div>
          {about.milestones.length > 0 && (
            <ol className="about__story">
              {about.milestones.map((m, idx) => (
                <li
                  className="about__step"
                  key={`${m.index || idx}-${m.label}`}
                  style={{ '--hue': m.hue || 'var(--hue-qt)' } as CSSProperties}
                >
                  <span className="about__badge">
                    <span className="about__num">{m.index || String(idx + 1).padStart(2, '0')}</span>
                    <span>{m.label}</span>
                  </span>
                  <p className="about__desc">{m.text}</p>
                </li>
              ))}
            </ol>
          )}

          {about.factGroups.length > 0 && (
            <dl className="about__facts">
              {about.factGroups.map((group) => (
                <div key={group.term} style={{ '--hue': group.hue || 'var(--hue-cc)' } as CSSProperties}>
                  <dt>{group.term}</dt>
                  <dd>
                    <ul className="about__tags">
                      {group.items.map((item) => (
                        <li className="about__tag" key={item}>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </section>
  )
}

export default About
