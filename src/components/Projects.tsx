import { Fragment, lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import claudeCodeGui from '../assets/claude-code-gui.webp'
import quickTranslate from '../assets/quicktranslate.webp'
import './Projects.css'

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
    what: '热键一按就弹出的翻译面板，不切窗口，不抢焦点。',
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
    what: '给 Claude Code 套的 macOS 桌面界面：多会话、本地存档、流式输出，右边直接看 diff。',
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
    what: '顺序表到堆、二叉树、排序，C 手写，每个结构配一套测试。',
    detail: '三路快排一次划分出小于、等于、大于三段，等于的那段不再递归，大量重复元素时不会退化到 O(N²)。',
    link: 'https://github.com/d2025440304-ops/DataStructure_Employment',
    layout: 'code',
    hue: 'var(--hue-ds)',
  },
]

const ClaudeGuiDemo = lazy(() => import('./ClaudeGuiDemo'))
const CodePanel = lazy(() => import('./CodePanel'))
const QuickTranslateDemo = lazy(() => import('./QuickTranslateDemo'))

/** 互动演示与代码面板按体积分包；加载期间保留深色展台框，避免页面跳动 */
function DemoFallback({ label }: { label: string }) {
  return (
    <div className="frame demo" role="status">
      {label}
    </div>
  )
}

const pad2 = (n: number) => String(n).padStart(2, '0')

/** 长项目名在下划线处允许换行；用 <wbr> 替代零宽空格，复制文本不会夹带不可见字符 */
function breakableName(name: string) {
  return name.split('_').map((part, i) => (
    <Fragment key={`${part}-${i}`}>
      {i > 0 && (
        <>
          _<wbr />
        </>
      )}
      {part}
    </Fragment>
  ))
}

type TiltState = {
  rx: number
  ry: number
  tx: number
  ty: number
  gx: number
  gy: number
  active: boolean
  raf: number
}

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
  const tiltRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef<TiltState>({
    rx: 0,
    ry: 0,
    tx: 0,
    ty: 0,
    gx: 50,
    gy: 35,
    active: false,
    raf: 0,
  })
  const flat = demoActive || !project.shot

  if (demoActive && !mountedDemo) {
    setMountedDemo(true)
  }

  useEffect(() => {
    const st = stateRef.current
    return () => cancelAnimationFrame(st.raf)
  }, [])

  const scheduleTilt = () => {
    const st = stateRef.current
    if (st.raf) return
    const tick = () => {
      st.raf = 0
      const el = tiltRef.current
      if (!el) return
      st.rx += (st.tx - st.rx) * 0.16
      st.ry += (st.ty - st.ry) * 0.16
      el.style.setProperty('--rx', `${st.rx.toFixed(2)}deg`)
      el.style.setProperty('--ry', `${st.ry.toFixed(2)}deg`)
      el.style.setProperty('--gx', `${st.gx.toFixed(1)}%`)
      el.style.setProperty('--gy', `${st.gy.toFixed(1)}%`)

      if (Math.abs(st.tx - st.rx) > 0.03 || Math.abs(st.ty - st.ry) > 0.03) {
        st.raf = requestAnimationFrame(tick)
      }
    }
    st.raf = requestAnimationFrame(tick)
  }

  // 代码面板或切换到互动面板时把倾角归零，避免操作时面板晃动
  useEffect(() => {
    if (!flat) return
    const st = stateRef.current
    st.tx = 0
    st.ty = 0
    st.active = false
    tiltRef.current?.classList.remove('stage__tilt--active')
    scheduleTilt()
  }, [flat])

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (flat || e.pointerType !== 'mouse') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = tiltRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) return
    const nx = (e.clientX - r.left) / r.width
    const ny = (e.clientY - r.top) / r.height
    const st = stateRef.current
    st.tx = (0.5 - ny) * 8.5
    st.ty = (nx - 0.5) * 10
    st.gx = nx * 100
    st.gy = ny * 100
    if (!st.active) {
      st.active = true
      el.classList.add('stage__tilt--active')
    }
    scheduleTilt()
  }

  const onPointerLeave = () => {
    const st = stateRef.current
    st.tx = 0
    st.ty = 0
    st.active = false
    tiltRef.current?.classList.remove('stage__tilt--active')
    scheduleTilt()
  }

  return (
    <div className="stage__visual">
      <div className="stage__glow" aria-hidden="true" />
      <div className="stage__motion">
        <div
          ref={tiltRef}
          className={`stage__tilt ${flat ? 'stage__tilt--flat' : ''}`}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        >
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
                  <span className="frame-btn__hint" aria-hidden="true">
                    放大查看
                  </span>
                </button>
              </div>

              {mountedDemo && (
                <div hidden={!demoActive}>
                  <Suspense fallback={<DemoFallback label="正在载入互动演示…" />}>
                    {project.key === 'quicktranslate' ? (
                      <QuickTranslateDemo />
                    ) : (
                      <ClaudeGuiDemo />
                    )}
                  </Suspense>
                </div>
              )}
            </>
          ) : (
            <Suspense fallback={<DemoFallback label="正在载入代码演示…" />}>
              <CodePanel />
            </Suspense>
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
  const stageRefs = useRef<(HTMLElement | null)[]>([])
  const closeRef = useRef<HTMLButtonElement>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  // 不支持 CSS 滚动驱动动画的浏览器（如部分 Safari / Firefox）：用轻量 Observer 做渐亮兜底
  useEffect(() => {
    if (
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('animation-timeline', 'view()')
    ) {
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const els = stageRefs.current.filter((el): el is HTMLElement => el !== null)
    if (!els.length || typeof IntersectionObserver === 'undefined') return

    for (const el of els) {
      const rect = el.getBoundingClientRect()
      if (rect.top > window.innerHeight * 0.92) {
        el.dataset.reveal = 'wait'
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement
            target.dataset.reveal = 'in'
            observer.unobserve(target)
          }
        }
      },
      { threshold: 0.14 },
    )

    for (const el of els) {
      if (el.dataset.reveal === 'wait') observer.observe(el)
    }

    return () => observer.disconnect()
  }, [])

  // 大图检视打开时锁滚动、聚焦关闭按钮、支持 Esc 退出，关闭后归还焦点
  useEffect(() => {
    if (!lightbox) return
    const root = document.documentElement
    const prevOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null)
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
        <p className="works__lede">三个仓库，从 C 到 Swift 到 TypeScript——难点写在每条里，能点开试玩。</p>
      </div>

      {projects.map((p, idx) => (
        <article
          className={`stage stage--${p.layout} ${demoOpen[p.key] ? 'stage--demo' : ''}`}
          key={p.key}
          ref={(el) => {
            stageRefs.current[idx] = el
          }}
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
                {/* 下划线后可换行，长名字窄栏里不断词 */}
                <h3 className="stage__name text-sheen">{breakableName(p.name)}</h3>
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

      {lightbox && (
        <div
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
            <figcaption className="lightbox__cap">
              <span className="lightbox__name">{lightbox.name}</span>
              <span className="lightbox__alt">{lightbox.shot.alt}</span>
            </figcaption>
          </figure>
        </div>
      )}
    </section>
  )
}

export default Projects
