import type { CSSProperties } from 'react'
import avatarImg from '../assets/avatar.webp'
import './About.css'

/**
 * 关于板块：编辑式作者档案
 * 左侧是清晰的个人头像与站点 metadata，右侧只用细线分出
 * 三段经历和三组技术事实，不再使用圆角玻璃里程碑卡片。
 */

const milestones = [
  {
    index: '01',
    label: '起步',
    hue: 'var(--hue-ds)',
    text: '从 C 起步，把课本上的数据结构一个个亲手实现、配测试跑通。这是后面所有项目的地基。',
  },
  {
    index: '02',
    label: '工具',
    hue: 'var(--hue-qt)',
    text: '后来做了两个自己每天在用的东西：macOS 即时翻译面板，以及 Claude Code 的桌面界面。一个解决热键调用，一个解决会话、流式输出和本地保存。',
  },
  {
    index: '03',
    label: '当下',
    hue: 'var(--hue-cc)',
    text: '现在在补操作系统、网络和 C++ 工程化，也在备考蓝桥杯。这个网站本身也是练手的一部分。',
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

/** 关于区：渲染作者档案、三段经历与技术规格表 */
function About() {
  return (
    <section className="chapter about" id="about">
      <div className="container about__layout">
        <div className="about__identity">
          <img className="about__avatar" src={avatarImg} alt="Dai 的头像" width="160" height="157" />
          <div className="about__idcopy">
            <h2 className="chapter__title text-sheen">关于</h2>
            <p className="about__meta">DAI / DBEXY.ME</p>
          </div>
        </div>

        <div className="about__main">
          <ol className="about__story">
            {milestones.map((m) => (
              <li className="about__step" key={m.index} style={{ '--hue': m.hue } as CSSProperties}>
                <span className="about__num">{m.index}</span>
                <div>
                  <h3 className="about__label">{m.label}</h3>
                  <p className="about__desc">{m.text}</p>
                </div>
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
