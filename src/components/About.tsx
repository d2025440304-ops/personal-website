import type { CSSProperties } from 'react'
import './About.css'

const milestones = [
  { index: '01', label: '起步', hue: 'var(--hue-ds)', text: '上手是从 C 开始的。课本上的数据结构我一个个自己实现、配测试跑通——后面所有项目都搭在这上面。' },
  { index: '02', label: '工具', hue: 'var(--hue-qt)', text: '后来做了两个自己每天都在用的东西：一个 macOS 热键翻译面板，按一下就弹出来，不抢当前窗口的焦点；一个给 Claude Code 命令行套的桌面界面，把对话搬进真正的窗口里。' },
  { index: '03', label: '当下', hue: 'var(--hue-cc)', text: '最近在补计算机基础和 C++ 工程化，也在备考蓝桥杯。这个网站本身也是一次练手。' },
]

const factGroups = [
  { term: '写过的语言', hue: 'var(--hue-ds)', items: ['C', 'C++', 'Swift', 'TypeScript'] },
  { term: '常用的家什', hue: 'var(--hue-cc)', items: ['Git', 'Linux', 'GDB', 'CMake', 'Electron', 'React', 'SQLite'] },
  { term: '正在学', hue: 'var(--hue-qt)', items: ['数据结构与算法', '操作系统', '计算机网络', 'C++ 工程化'] },
]

/** 关于板块：编辑部档案栏 + 编年细线表 + 事实表 */
function About() {
  return (
    <section className="chapter about" id="about">
      <div className="container chapter__grid">
        <div className="about__side">
          <p className="idx-head"><span className="idx-num">02</span><span className="idx-slash">/</span><span className="idx-en">ABOUT</span></p>
          <h2 className="chapter__title">关于</h2>
          <div className="about__portrait">
            <img src="/covers/portrait.webp" alt="Dai 的头像" width="334" height="328" decoding="async" />
          </div>
          <p className="about__identity">DAI · BACKEND · 11 REPOS</p>
        </div>

        <div>
          <ol className="about__story">
            {milestones.map((m) => (
              <li className="about__step" key={m.index} style={{ '--hue': m.hue } as CSSProperties}>
                <span className="about__badge"><span className="about__num">{m.index}</span><span>{m.label}</span></span>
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
                    {group.items.map((item) => <li className="about__tag" key={item}>{item}</li>)}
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
