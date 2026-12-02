import type { CSSProperties } from 'react'
import './About.css'

/**
 * 关于板块
 * 只讲仓库能证明的事：从 C 手写数据结构，到 Swift 和 TypeScript 做能用的东西。
 * 用轻量里程碑卡片与胶囊标签收束中后段节奏，和前半段的项目展台保持一致。
 */

const milestones = [
  {
    index: '01',
    label: '起步',
    hue: 'var(--hue-ds)',
    text: '从 C 起步：课本上的数据结构一个个手写、配测试跑通——后面所有项目的地基。',
  },
  {
    index: '02',
    label: '工具',
    hue: 'var(--hue-qt)',
    text: '做了两个自己每天在用的东西：macOS 热键翻译，和给 Claude Code 套的桌面界面。',
  },
  {
    index: '03',
    label: '当下',
    hue: 'var(--hue-cc)',
    text: '正在补计算机基础和 C++ 工程化，备考蓝桥杯。这个网站也是练手作品。',
  },
]

const factGroups = [
  {
    term: '写过的语言',
    hue: 'var(--hue-ds)',
    items: ['C', 'C++', 'Swift', 'TypeScript'],
  },
  {
    term: '常用技术栈',
    hue: 'var(--hue-cc)',
    items: ['Git', 'Linux', 'GDB', 'CMake', 'Electron', 'React', 'SQLite'],
  },
  {
    term: '正在学',
    hue: 'var(--hue-qt)',
    items: ['数据结构与算法', '操作系统', '计算机网络', 'C++ 工程化'],
  },
]

function About() {
  return (
    <section className="chapter" id="about">
      <div className="container chapter__grid">
        <h2 className="chapter__title text-sheen">关于</h2>

        <div>
          <ol className="about__story">
            {milestones.map((m) => (
              <li
                className="about__step"
                key={m.index}
                style={{ '--hue': m.hue } as CSSProperties}
              >
                <span className="about__badge">
                  <span className="about__num">{m.index}</span>
                  <span>{m.label}</span>
                </span>
                <p className="about__desc">{m.text}</p>
              </li>
            ))}
          </ol>

          <dl className="about__facts">
            {factGroups.map((group) => (
              <div key={group.term} style={{ '--hue': group.hue } as CSSProperties}>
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
        </div>
      </div>
    </section>
  )
}

export default About
