import claudeCodeGui from '../assets/claude-code-gui.webp'
import './Projects.css'

/**
 * 项目板块
 * 三个仓库，三种语言。每个项目写三件事：它是什么、用了什么、最难的那一处工程细节。
 * 细节全部来自仓库代码，不是修饰；有真实截图的才放图，没有就只靠排版。
 */

type Shot = {
  src: string
  alt: string
  width: number
  height: number
}

type Project = {
  name: string
  tech: string[]
  what: string
  /** 真实的技术点，来自仓库 */
  detail: string
  link: string
  shot?: Shot
}

const projects: Project[] = [
  {
    name: 'Claude Code GUI',
    tech: ['TypeScript', 'Electron', 'React', 'SQLite'],
    what: '给 Claude Code 命令行工具做的 macOS 桌面界面：多窗口会话、本地持久化、流式响应，右侧直接看改动的 diff。',
    detail: '助手回复按节流增量写进 SQLite，流式输出中途崩溃，已经收到的部分也不会丢。',
    link: 'https://github.com/d2025440304-ops/Claude-code-GUI',
    shot: {
      src: claudeCodeGui,
      alt: 'Claude Code GUI 的主窗口：左侧是按项目分组的会话列表，中间是对话区，右侧面板显示代码改动的 diff',
      width: 1800,
      height: 1130,
    },
  },
  {
    name: 'QuickTranslate',
    tech: ['Swift', 'macOS', 'Swift Testing'],
    what: '按一下热键就弹出的即时翻译面板，不切应用，也不抢走当前窗口的焦点。',
    detail: '四个翻译端点同时请求，谁先成功用谁；失败的端点冷却 60 秒后自动回到队列。71 个单元测试覆盖。',
    link: 'https://github.com/d2025440304-ops/QuickTrans_macOS',
  },
  {
    name: 'DataStructure_Employment',
    tech: ['C', 'CMake'],
    what: '从顺序表一路手写到堆和二叉树，每个结构配一个自己的测试驱动。',
    detail: '顺序表、链表、栈、队列、堆、二叉树，用一套 CMake 组织起来，先写测试再写实现。',
    link: 'https://github.com/d2025440304-ops/DataStructure_Employment',
  },
]

function Projects() {
  return (
    <section className="chapter" id="projects">
      <div className="container chapter__grid">
        <h2 className="chapter__title">项目</h2>

        <div className="projects">
          {projects.map((p) => (
            <article className="project" key={p.name}>
              <h3 className="project__name">{p.name}</h3>
              <p className="project__tech">{p.tech.join('、')}</p>
              <p className="project__what">{p.what}</p>
              <p className="project__detail">{p.detail}</p>
              <a className="link project__link" href={p.link} target="_blank" rel="noopener noreferrer">
                在 GitHub 查看源码
              </a>

              {p.shot && (
                <img
                  className="project__shot"
                  src={p.shot.src}
                  alt={p.shot.alt}
                  width={p.shot.width}
                  height={p.shot.height}
                  loading="lazy"
                  decoding="async"
                />
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Projects
