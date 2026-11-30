import './Projects.css'

/**
 * 项目板块
 * 三个仓库，三种语言。每条只写一句它是什么，加一个真实的工程细节——
 * 细节全部来自仓库代码，不是修饰。
 */

type Project = {
  name: string
  lang: string
  what: string
  /** 真实的技术点，来自仓库 */
  detail: string
  link: string
}

const projects: Project[] = [
  {
    name: 'Claude Code GUI',
    lang: 'TypeScript · Electron',
    what: '给 Claude Code 命令行工具做的 macOS 桌面界面，多窗口会话、SQLite 本地持久化、流式响应。',
    detail:
      '助手回复按节流增量写进数据库，流式中途崩了也能保住已收到的部分。',
    link: 'https://github.com/d2025440304-ops/Claude-code-GUI',
  },
  {
    name: 'QuickTranslate',
    lang: 'Swift · macOS',
    what: '按一下热键就出来的即时翻译，不切应用、不抢焦点。',
    detail:
      '四个翻译端点并发竞速，先成功者胜出，失败的冷却 60 秒后自动回归。71 个单元测试。',
    link: 'https://github.com/d2025440304-ops/QuickTrans_macOS',
  },
  {
    name: 'DataStructure_Employment',
    lang: 'C · CMake',
    what: '从顺序表一路手写到堆和二叉树，每个结构配自己的测试驱动。',
    detail: '顺序表、链表、栈、队列、堆、二叉树，一套 CMake 组织，测试先于实现。',
    link: 'https://github.com/d2025440304-ops/DataStructure_Employment',
  },
]

function Projects() {
  return (
    <section className="section" id="projects">
      <div className="container">
        <h2 className="section-title" data-index="03">
          项目
        </h2>

        <ul className="projects">
          {projects.map((p) => (
            <li key={p.name}>
              <a className="project" href={p.link} target="_blank" rel="noopener noreferrer">
                <div className="project__head">
                  <h3 className="project__name">{p.name}</h3>
                  <span className="project__lang">{p.lang}</span>
                </div>
                <p className="project__what">{p.what}</p>
                <p className="project__detail">{p.detail}</p>
                <span className="project__link">
                  查看源码 <span aria-hidden="true">→</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default Projects
