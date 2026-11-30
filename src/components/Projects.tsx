import type { CSSProperties } from 'react'
import claudeCodeGui from '../assets/claude-code-gui.webp'
import quickTranslate from '../assets/quicktranslate.webp'
import CodePanel from './CodePanel'
import './Projects.css'

/**
 * 项目板块 —— 三个展台
 * 每个项目单独占一段，构图各不相同，背后的环境光取自它自己的截图色调。
 * 文字写三件事：它是什么、用了什么、最难的那一处工程细节，全部来自仓库代码。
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
  /** 构图：center 截图居中在上；split 文字左截图右；code 代码左文字右 */
  layout: 'center' | 'split' | 'code'
  /** 环境光颜色，对应 index.css 里的 --hue-* */
  hue: string
  /** 没有截图的项目用代码面板代替 */
  shot?: Shot
}

const projects: Project[] = [
  {
    name: 'QuickTranslate',
    tech: ['Swift', 'macOS', 'Swift Testing'],
    what: '按一下热键就弹出的即时翻译面板，不切应用，也不抢走当前窗口的焦点。',
    detail: '四个翻译端点同时请求，谁先成功用谁；失败的端点冷却 60 秒后自动回到队列。71 个单元测试覆盖。',
    link: 'https://github.com/d2025440304-ops/QuickTrans_macOS',
    layout: 'center',
    hue: 'var(--hue-qt)',
    shot: {
      src: quickTranslate,
      alt: 'QuickTranslate 的翻译面板：上方原句框里是 QuickTranslate，下方译文框里是"快速翻译"，背景是半透明的毛玻璃',
      width: 1024,
      height: 741,
    },
  },
  {
    name: 'Claude Code GUI',
    tech: ['TypeScript', 'Electron', 'React', 'SQLite'],
    what: '给 Claude Code 命令行工具做的 macOS 桌面界面：多窗口会话、本地持久化、流式响应，右侧直接看改动的 diff。',
    detail: '助手回复按节流增量写进 SQLite，流式输出中途崩溃，已经收到的部分也不会丢。',
    link: 'https://github.com/d2025440304-ops/Claude-code-GUI',
    layout: 'split',
    hue: 'var(--hue-cc)',
    shot: {
      src: claudeCodeGui,
      alt: 'Claude Code GUI 的主窗口：左侧是按项目分组的会话列表，中间是对话区，右侧面板显示代码改动的 diff',
      width: 1800,
      height: 1130,
    },
  },
  {
    name: 'DataStructure_Employment',
    tech: ['C', 'CMake'],
    what: '从顺序表一路手写到堆、二叉树和排序，每个结构配一个自己的测试驱动。',
    detail: '三路快排一次划分出小于、等于、大于三段，等于的那段不再递归，大量重复元素时不会退化到 O(N²)。',
    link: 'https://github.com/d2025440304-ops/DataStructure_Employment',
    layout: 'code',
    hue: 'var(--hue-ds)',
  },
]

function Projects() {
  return (
    <section className="works" id="projects">
      <div className="container works__head">
        <h2 className="works__title text-sheen">项目</h2>
        <p className="works__lede">三个仓库，三种语言。每个都写了我在里面解决的那个难点。</p>
      </div>

      {projects.map((p) => (
        <article
          className={`stage stage--${p.layout}`}
          key={p.name}
          style={{ '--hue': p.hue } as CSSProperties}
        >
          <div className="container stage__inner">
            <div className="stage__visual">
              <div className="stage__glow" aria-hidden="true" />
              {p.shot ? (
                <img
                  className="frame"
                  src={p.shot.src}
                  alt={p.shot.alt}
                  width={p.shot.width}
                  height={p.shot.height}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <CodePanel />
              )}
            </div>

            <div className="stage__text">
              <div className="stage__title">
                {/* 下划线后插零宽空格，长名字窄栏里只在下划线处换行 */}
                <h3 className="stage__name text-sheen">{p.name.replace('_', '_\u200b')}</h3>
                <p className="stage__tech">{p.tech.join('、')}</p>
              </div>
              <div className="stage__body">
                <p className="stage__what">{p.what}</p>
                <p className="stage__detail">{p.detail}</p>
                <a className="link stage__link" href={p.link} target="_blank" rel="noopener noreferrer">
                  在 GitHub 查看源码
                </a>
              </div>
            </div>
          </div>
        </article>
      ))}
    </section>
  )
}

export default Projects
