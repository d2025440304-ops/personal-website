import type { CSSProperties } from 'react'
import './About.css'

/**
 * 关于板块
 * 左侧是个人头像与一句身份陈述，右侧按“地基 / 工具 / 当下”组织经历；
 * 语言、技术与正在学习的部分收成表格化事实，而不是一排装饰卡片。
 */

const milestones = [
  {
    index: '01',
    label: '地基',
    hue: 'var(--hue-ds)',
    text: '从 C 开始，把顺序表、堆、树和排序一个个亲手实现，再给每个结构补上边界测试。它不快，但让我知道每个抽象底下到底发生了什么。',
  },
  {
    index: '02',
    label: '工具',
    hue: 'var(--hue-qt)',
    text: '后来开始做每天真的会打开的东西：热键即时翻译面板，以及给 Claude Code 命令行套的桌面界面。它们都先解决我自己的卡顿，再慢慢补工程细节。',
  },
  {
    index: '03',
    label: '当下',
    hue: 'var(--hue-cc)',
    text: '现在系统补操作系统、计算机网络和 C++ 工程化，也在准备蓝桥杯。目标很朴素：把后端需要的基本功练到可以随手调用。',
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
    <section className="about" id="about">
      <div className="container about__grid">
        <div className="about__identity">
          <div className="about__portrait">
            <img
              src="/images/dai-portrait.webp"
              alt="Dai 的个人头像"
              width="334"
              height="328"
              loading="lazy"
              decoding="async"
            />
          </div>
          <p className="about__statement">
            Dai，后端方向的大一学生。写工具，也写底层练习；更在意一个东西能不能长期用，而不是第一眼看起来热不热闹。
          </p>
        </div>

        <div className="about__main">
          <h2 className="about__title text-sheen">先把基础写进手里，再把工具做进日常。</h2>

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
