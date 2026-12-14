import { Fragment, lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { type Project, type Shot } from '../data/projects'
import { safeHref, safeImageSrc } from '../security/url'
import { useSiteContent } from './siteContentContext'
import { useInlineEdit, type InlineTarget } from './inlineEditContext'
import { EditableImageTrigger, EditableText, InlineAddButton, InlineInspectButton } from './InlineEditable'
import './Projects.css'

const TECH_HERO_TARGET: InlineTarget = { kind: 'singleton', channel: 'tech', type: 'hero' }

/**
 * 项目板块 —— 三个展台
 * 每个项目单独占一段，构图各不相同，背后的环境光取自它自己的截图色调。
 * 截图展台带有明显的 3D 滚动进场亮起与克制悬停反馈；
 * 点击截图可放大看原图，也可直接切换成迷你互动演示体验核心机制。
 */

type LightboxItem = {
  name: string
  hue: string
  shot: Shot
}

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


/** 只有代码里确实有对应互动实现的展台，才允许出现「试玩」开关 */
function canToggleDemo(project: Project) {
  return Boolean(project.shot && project.demo && project.demoLabel && project.demo !== 'code-panel')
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
  const [videoVisible, setVideoVisible] = useState(false)
  const demoVisible = demoActive && canToggleDemo(project) && !videoVisible
  const flat = demoVisible || videoVisible || !project.shot

  if (demoVisible && !mountedDemo) {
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

  const inline = useInlineEdit()
  const projectTarget: InlineTarget = { kind: 'slug', channel: 'tech', type: 'tech_project', slug: project.key }

  return (
    <div className="stage__visual">
      <div className="stage__glow" aria-hidden="true" />
      <div className="stage__motion">
        <div
          ref={tiltRef}
          className={`stage__tilt ${flat ? 'stage__tilt--flat' : ''}`}
          style={inline ? { position: 'relative' } : undefined}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        >
          {project.shot ? (
            <>
              <div hidden={demoVisible || videoVisible}>
                <button
                  type="button"
                  className="frame frame-btn"
                  aria-label={`放大查看 ${project.name} 截图`}
                  onClick={(e) => onOpenLightbox(e.currentTarget)}
                >
                  <img
                    className="frame-btn__img"
                    src={safeImageSrc(project.shot.src)}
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

              {videoVisible && project.video && (
                <div>
                  <video
                    className="frame frame--video"
                    src={project.video}
                    controls
                    autoPlay
                    playsInline
                  />
                </div>
              )}

              {mountedDemo && (
                <div hidden={!demoVisible}>
                  <Suspense fallback={<DemoFallback label="正在载入互动演示…" />}>
                    {project.demo === 'quicktranslate' ? (
                      <QuickTranslateDemo />
                    ) : project.demo === 'claude-gui' ? (
                      <ClaudeGuiDemo />
                    ) : null}
                  </Suspense>
                </div>
              )}
            </>
          ) : project.demo === 'code-panel' ? (
            <Suspense fallback={<DemoFallback label="正在载入代码演示…" />}>
              <CodePanel />
            </Suspense>
          ) : (
            <DemoFallback label={project.name} />
          )}
          <EditableImageTrigger
            target={projectTarget}
            imageField="shot"
            label="项目截图"
            hasCustomImage={Boolean(project.shot)}
            mode="overlay"
          />
        </div>
      </div>

      {(canToggleDemo(project) || Boolean(project.video)) && (
        <div className="stage__bar">
          {canToggleDemo(project) && (
            <button
              type="button"
              className={`stage__toggle ${demoVisible ? 'stage__toggle--active' : ''}`}
              aria-pressed={demoVisible}
              onClick={() => {
                setVideoVisible(false)
                onToggleDemo()
              }}
            >
              {demoVisible ? '返回截图' : project.demoLabel}
            </button>
          )}
          {project.video && (
            <button
              type="button"
              className={`stage__toggle ${videoVisible ? 'stage__toggle--active' : ''}`}
              aria-pressed={videoVisible}
              onClick={() => setVideoVisible((v) => !v)}
            >
              {videoVisible ? '返回截图' : '观看演示视频'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Projects() {
  const { tech } = useSiteContent()
  const inline = useInlineEdit()
  const projects = tech.projects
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
  }, [projects.length])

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
    setLightbox({ name: p.name, hue: p.hue || 'var(--hue-qt)', shot: p.shot })
  }

  const toggleDemo = (project: Project) => {
    if (!canToggleDemo(project)) return
    setDemoOpen((prev) => ({ ...prev, [project.key]: !prev[project.key] }))
  }

  return (
    <section className="works" id="projects">
      <div className="container works__head">
        <h2 className="works__title text-sheen">
          <EditableText target={TECH_HERO_TARGET} label="项目板块标题" field="sectionTitle1" value={tech.hero.sectionTitle1 || '项目'} />
          <InlineAddButton channel="tech" type="tech_project" label="新增项目" />
        </h2>
        {((tech.hero.sectionIntro1 ?? '') !== '' || inline) && (
          <p className="works__lede">
            <EditableText
              target={TECH_HERO_TARGET}
              label="项目板块导语"
              field="sectionIntro1"
              multiline
              value={tech.hero.sectionIntro1 ?? ''}
              placeholder="点击补充项目板块导语（可选）"
            />
          </p>
        )}
      </div>

      {projects.map((p, idx) => {
        const projectTarget: InlineTarget = { kind: 'slug', channel: 'tech', type: 'tech_project', slug: p.key }
        const link = safeHref(p.link)
        return (
          <article
            className={`stage stage--${p.layout || 'split'} ${demoOpen[p.key] && canToggleDemo(p) ? 'stage--demo' : ''}`}
            key={p.key}
            ref={(el) => {
              stageRefs.current[idx] = el
            }}
            style={{ '--hue': p.hue || 'var(--hue-qt)' } as CSSProperties}
          >
            <div className="container stage__inner">
              <StageVisual
                project={p}
                demoActive={Boolean(demoOpen[p.key]) && canToggleDemo(p)}
                onOpenLightbox={(trigger) => openLightbox(p, trigger)}
                onToggleDemo={() => toggleDemo(p)}
              />

              <div className="stage__text">
                <div className="stage__title">
                  <p className="stage__index" aria-hidden="true">
                    {pad2(idx + 1)} / {pad2(projects.length)}
                  </p>
                  <h3 className="stage__name text-sheen">
                    <EditableText target={projectTarget} label="项目名称" field="name" value={p.name}>
                      {breakableName(p.name)}
                    </EditableText>
                    <InlineInspectButton target={projectTarget} label="技术栈 / 链接 / 删除" />
                  </h3>
                  {p.tech.length > 0 && <p className="stage__tech">{p.tech.join('、')}</p>}
                </div>
                <div className="stage__body">
                  <p className="stage__what">
                    <EditableText target={projectTarget} label="项目一句话说明" field="what" multiline value={p.what} />
                  </p>
                  {(p.detail || inline) && (
                    <p className="stage__detail">
                      <EditableText
                        target={projectTarget}
                        label="技术细节"
                        field="detail"
                        multiline
                        value={p.detail ?? ''}
                        placeholder="点击补充技术难点与细节（可选）"
                      />
                    </p>
                  )}
                  {link && (
                    <a className="link stage__link" href={link} target="_blank" rel="noopener noreferrer">
                      <EditableText
                        target={TECH_HERO_TARGET}
                        label="源码链接文案"
                        field="projectLinkLabel"
                        value={tech.hero.projectLinkLabel || '在 GitHub 查看源码'}
                      />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </article>
        )
      })}

      {lightbox && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${lightbox.name} 原图预览`}
          style={{ '--hue': lightbox.hue || 'var(--hue-qt)' } as CSSProperties}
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
              src={safeImageSrc(lightbox.shot.src)}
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
