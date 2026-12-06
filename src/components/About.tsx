import type { CSSProperties } from 'react'
import { useSiteContent } from './siteContentContext'
import { patchObjectArrayAt, useInlineEdit, type InlineTarget } from './inlineEditContext'
import { EditableText, InlineInspectButton } from './InlineEditable'
import './About.css'

const ABOUT_TARGET: InlineTarget = { kind: 'singleton', channel: 'tech', type: 'tech_about' }

/**
 * 关于板块
 * 里程碑卡片与技术栈标签从 SiteContent 读取；画布态下点击标题、里程碑或分组均可就地改写。
 */
function About() {
  const { tech } = useSiteContent()
  const inline = useInlineEdit()
  const about = tech.about

  return (
    <section className="chapter" id="about">
      <div className="container chapter__grid">
        <div>
          <h2 className="chapter__title text-sheen">
            <EditableText target={ABOUT_TARGET} label="关于标题" field="title" value={about.title} />
          </h2>
          {(about.lede || inline) && (
            <p className="space__intro">
              <EditableText
                target={ABOUT_TARGET}
                label="关于副标题"
                field="lede"
                value={about.lede ?? ''}
                placeholder="点击补充关于副标题（可选）"
              />
            </p>
          )}
          <InlineInspectButton target={ABOUT_TARGET} label="编辑关于 / 增删里程碑" />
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
                    <span className="about__num">
                      <EditableText
                        target={ABOUT_TARGET}
                        label="里程碑序号"
                        value={m.index || String(idx + 1).padStart(2, '0')}
                        applyValue={patchObjectArrayAt('milestones', idx, 'index')}
                      />
                    </span>
                    <span>
                      <EditableText
                        target={ABOUT_TARGET}
                        label="里程碑标题"
                        value={m.label}
                        applyValue={patchObjectArrayAt('milestones', idx, 'label')}
                      />
                    </span>
                  </span>
                  <p className="about__desc">
                    <EditableText
                      target={ABOUT_TARGET}
                      label={`里程碑「${m.label}」文案`}
                      multiline
                      value={m.text}
                      applyValue={patchObjectArrayAt('milestones', idx, 'text')}
                    />
                  </p>
                </li>
              ))}
            </ol>
          )}

          {about.factGroups.length > 0 && (
            <dl className="about__facts">
              {about.factGroups.map((group, gIdx) => (
                <div key={`${gIdx}-${group.term}`} style={{ '--hue': group.hue || 'var(--hue-cc)' } as CSSProperties}>
                  <dt>
                    <EditableText
                      target={ABOUT_TARGET}
                      label="技能分组名"
                      value={group.term}
                      applyValue={patchObjectArrayAt('factGroups', gIdx, 'term')}
                    />
                  </dt>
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
