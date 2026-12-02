import { memo, useEffect, useRef, useState, type CSSProperties } from 'react'
import { lazy, Suspense } from 'react'
import claudeCodeGui from '../assets/claude-code-gui.webp'
import quickTranslate from '../assets/quicktranslate.webp'
import CodePanel from './CodePanel'
import './Projects.css'

// 试玩 demo 只在用户点开时才需要，拆成独立 chunk，从首屏 JS 中卸掉
const QuickTranslateDemo = lazy(() => import('./QuickTranslateDemo'))
const ClaudeGuiDemo = lazy(() => import('./ClaudeGuiDemo'))

/**
 * 项目板块 —— 三个展台
 * 每个项目单独占一段，构图各不相同，背后的环境光取自它自己的截图色调。
 * 截图展台带有明显的 3D 滚动进场亮起与克制悬停反馈；
 * 点击截图可放大看原图，也可直接切换成迷你互动演示体验核心机制。
 */

type Shot = {
  src: string
  alt: string
  width: number
  height: number
}

type ProjectKey = 'quicktranslate' | 'claude-gui' | 'datastructure'

type Project = {
  key: ProjectKey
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
  /** 试玩按钮文案（动宾结构） */
  demoLabel?: string
}

type LightboxItem = {
  name: string
  hue: string
  shot: Shot
}

const projects: Project[] = [
  {
    key: 'quicktranslate',
    name: 'QuickTranslate',
    tech: ['Swift', 'macOS', 'Swift Testing'],
    what: '按一下热键就弹出的即时翻译面板，不切应用，也不抢走当前窗口的焦点。',
    detail: '四个翻译端点同时请求，谁先成功用谁；失败的端点冷却 60 秒后自动回到队列。82 个 @Test 用例覆盖（Swift Testing）。',
    link: 'https://github.com/d2025440304-ops/QuickTrans_macOS',
    layout: 'center',
    hue: 'var(--hue-qt)',
    demoLabel: '试玩四路竞速',
    shot: {
      src: quickTranslate,
      alt: 'QuickTranslate 的翻译面板：上方原句框里是 QuickTranslate，下方译文框里是"快速翻译"，背景是半透明的毛玻璃',
      width: 1024,
      height: 741,
    },
  },
  {
    key: 'claude-gui',
    name: 'Claude Code GUI',
    tech: ['TypeScript', 'Electron', 'React', 'SQLite'],
    what: '给 Claude Code 命令行工具做的 macOS 桌面界面：多窗口会话、本地持久化、流式响应，右侧直接看改动的 diff。',
    detail: '助手回复按节流增量写进 SQLite，流式输出中途崩溃，已经收到的部分也不会丢。',
    link: 'https://github.com/d2025440304-ops/Claude-code-GUI',
    layout: 'split',
    hue: 'var(--hue-cc)',
    demoLabel: '试玩断点续写',
    shot: {
      src: claudeCodeGui,
      alt: 'Claude Code GUI 的主窗口：左侧是按项目分组的会话列表，中间是对话区，右侧面板显示代码改动的 diff',
      width: 1800,
      height: 1130,
    },
  },
  {
    key: 'datastructure',
    name: 'DataStructure_Employment',
    tech: ['C', 'CMake'],
    what: '从顺序表一路手写到堆、二叉树和排序，每个结构都配一套自己的测试驱动。',
    detail: '三路快排一次划分出小于、等于、大于三段，等于的那段不再递归，大量重复元素时不会退化到 O(N²)。',
    link: 'https://github.com/d2025440304-ops/DataStructure_Employment',
    layout: 'code',
    hue: 'var(--hue-ds)',
  },
]

const pad2 = (n: number) => String(n).padStart(2, '0')

function StageVisual({
  project,
  demoActive,
  onOpenLightbox,
  onToggleDemo,
}: {
  project: Project
  demoActive: boolean
  onOpenLightbox: (trigger: HTMLButtonElement) => void
  onToggleDemo: () => void
}) {
  const [mountedDemo, setMountedDemo] = useState(false)
  if (demoActive && !mountedDemo) setMountedDemo(true)

  return (
    <div className="stage__visual">
      <div className="stage__glow" aria-hidden="true" />
      <div className="stage__motion">
        <div className="stage__media">
          {project.shot ? (
            <>
              <div hidden={demoActive}>
                <button
                  type="button"
                  className="frame frame-btn"
                  aria-label={`放大查看 ${project.name} 截图`}
                  onClick={(e) => onOpenLightbox(e.currentTarget)}
                >
                  <img
                    className="frame-btn__img"
                    src={project.shot.src}
                    alt={project.shot.alt}
                    width={project.shot.width}
                    height={project.shot.height}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="frame-btn__hint" aria-hidden="true">看大图</span>
                </button>
              </div>
              {mountedDemo && (
                <div hidden={!demoActive}>
                  <Suspense fallback={null}>
                    {project.key === 'quicktranslate' ? <QuickTranslateDemo /> : <ClaudeGuiDemo />}
                  </Suspense>
                </div>
              )}
            </>
          ) : (
            <CodePanel />
          )}
        </div>
      </div>
      {project.shot && (
        <div className="stage__bar">
          <button
            type="button"
            className={`stage__toggle ${demoActive ? 'stage__toggle--active' : ''}`}
            aria-pressed={demoActive}
            onClick={onToggleDemo}
          >
            {demoActive ? '返回截图' : project.demoLabel}
          </button>
        </div>
      )}
    </div>
  )
}

function Projects() {
  const [lightbox, setLightbox] = useState<LightboxItem | null>(null)
  const [demoOpen, setDemoOpen] = useState<Record<string, boolean>>({})
  const closeRef = useRef<HTMLButtonElement>(null)
  const lightboxRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  // 大图检视打开时锁滚动、聚焦关闭按钮、支持 Esc 退出，关闭后归还焦点
  useEffect(() => {
    if (!lightbox) return
    const root = document.documentElement
    const prevOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightbox(null)
        return
      }
      if (e.key !== 'Tab') return

      const focusable = lightboxRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable?.length) {
        e.preventDefault()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const activeElement = document.activeElement
      if (e.shiftKey && (activeElement === first || !lightboxRef.current?.contains(activeElement))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (activeElement === last || !lightboxRef.current?.contains(activeElement))) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      root.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      triggerRef.current?.focus()
    }
  }, [lightbox])

  const openLightbox = (p: Project, trigger: HTMLButtonElement) => {
    if (!p.shot) return
    triggerRef.current = trigger
    setLightbox({ name: p.name, hue: p.hue, shot: p.shot })
  }

  const toggleDemo = (key: ProjectKey) => {
    setDemoOpen((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <section className="works" id="projects">
      <div className="container works__head">
        <h2 className="works__title text-sheen">项目</h2>
        <p className="works__lede">三个仓库，从 C 到 Swift 再到 TypeScript。难点都写在旁边，能试玩的都留了入口。</p>
      </div>

      {projects.map((p, idx) => (
        <article
          className={`stage stage--${p.layout} ${demoOpen[p.key] ? 'stage--demo' : ''}`}
          key={p.key}
          style={{ '--hue': p.hue } as CSSProperties}
        >
          <div className="container stage__inner">
            <StageVisual
              project={p}
              demoActive={Boolean(demoOpen[p.key])}
              onOpenLightbox={(trigger) => openLightbox(p, trigger)}
              onToggleDemo={() => toggleDemo(p.key)}
            />

            <div className="stage__text">
              <div className="stage__title">
                <p className="stage__index" aria-hidden="true">
                  {pad2(idx + 1)} / {pad2(projects.length)}
                </p>
                {/* 下划线后插零宽空格，长名字窄栏里只在下划线处换行 */}
                <h3 className="stage__name text-sheen">{p.name.replace('_', '_\u200b')}</h3>
                <p className="stage__tech">{p.tech.join('、')}</p>
              </div>
              <div className="stage__body">
                <p className="stage__what">{p.what}</p>
                <p className="stage__detail">{p.detail}</p>
                <a className="link stage__link" href={p.link} target="_blank" rel="noopener noreferrer">
                  去 GitHub 看源码
                </a>
              </div>
            </div>
          </div>
        </article>
      ))}

      {lightbox && (
        <div
          ref={lightboxRef}
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${lightbox.name} 原图预览`}
          style={{ '--hue': lightbox.hue } as CSSProperties}
          onClick={() => setLightbox(null)}
        >
          <button
            ref={closeRef}
            type="button"
            className="lightbox__close"
            onClick={() => setLightbox(null)}
          >
            关闭
          </button>
          <figure className="lightbox__figure" onClick={(e) => e.stopPropagation()}>
            <img
              className="lightbox__img"
              src={lightbox.shot.src}
              alt={lightbox.shot.alt}
              width={lightbox.shot.width}
              height={lightbox.shot.height}
            />
          </figure>
        </div>
      )}
    </section>
  )
}

export default memo(Projects)
