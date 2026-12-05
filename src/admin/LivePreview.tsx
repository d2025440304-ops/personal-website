import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { AdminContentItem } from '../api/admin'
import type { ChannelId } from '../data/channels'
import Nav from '../components/Nav'
import Hero from '../components/Hero'
import Projects from '../components/Projects'
import About from '../components/About'
import Contact from '../components/Contact'
import Portal from '../components/Portal'
import { DovesBreak } from '../App'
import { SiteContentContext } from '../components/siteContentContext'
import type { ContentRecord } from './contentFormState'
import { buildPreviewSiteContent } from './previewContent'

const LifeView = lazy(() => import('../components/LifeView'))
const StudyView = lazy(() => import('../components/StudyView'))
const ThoughtsView = lazy(() => import('../components/ThoughtsView'))

type PreviewSurface = ChannelId | 'portal'

type Props = {
  items: AdminContentItem[]
  selected: AdminContentItem | null
  draftData: ContentRecord
  draftSortOrder: string
}

const SURFACE_OPTIONS: Array<{ id: PreviewSurface; label: string }> = [
  { id: 'tech', label: '技术' },
  { id: 'life', label: '生活' },
  { id: 'study', label: '学习' },
  { id: 'thoughts', label: '感悟' },
  { id: 'portal', label: '门扉' },
]

function targetAnchorForType(type?: string): string {
  switch (type) {
    case 'hero':
      return '#top'
    case 'tech_project':
      return '#projects'
    case 'tech_about':
      return '#about'
    case 'life_moment':
      return '#moments'
    case 'life_rhythm':
      return '#rhythm'
    case 'study_track':
      return '#tracks'
    case 'study_note':
      return '#notes'
    case 'thought_essay':
      return '#essays'
    case 'thought_fragment':
      return '#fragments'
    case 'site_settings':
      return '#contact'
    default:
      return '#top'
  }
}

function defaultSurface(selected: AdminContentItem | null): PreviewSurface {
  if (!selected) return 'tech'
  if (selected.channel === 'life' || selected.channel === 'study' || selected.channel === 'thoughts') {
    return selected.channel
  }
  return 'tech'
}

export default function LivePreview({ items, selected, draftData, draftSortOrder }: Props) {
  const [surfaceOverride, setSurfaceOverride] = useState<{ itemId: string | null; surface: PreviewSurface } | null>(null)
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop')
  const [containerWidth, setContainerWidth] = useState(560)
  const [contentHeight, setContentHeight] = useState(1400)
  const frameOuterRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)

  const selectedId = selected?.id ?? null
  const activeSurface: PreviewSurface =
    surfaceOverride && surfaceOverride.itemId === selectedId
      ? surfaceOverride.surface
      : defaultSurface(selected)

  const siteContent = useMemo(
    () => buildPreviewSiteContent(items, selected, draftData, draftSortOrder),
    [items, selected, draftData, draftSortOrder],
  )

  useEffect(() => {
    const outer = frameOuterRef.current
    if (!outer || typeof ResizeObserver === 'undefined') return
    const updateSize = () => {
      const nextWidth = outer.clientWidth
      if (nextWidth > 0) setContainerWidth(nextWidth)
    }
    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(outer)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const updateHeight = () => {
      const nextHeight = canvas.scrollHeight
      if (nextHeight > 0) setContentHeight(nextHeight)
    }
    updateHeight()
    const observer = new ResizeObserver(updateHeight)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [activeSurface, viewportMode, siteContent])

  const targetAnchor = targetAnchorForType(selected?.type)
  const virtualWidth = viewportMode === 'mobile' ? 390 : 1400
  const scale = viewportMode === 'mobile'
    ? Math.min(1, Math.max(0.5, (containerWidth - 16) / 390))
    : Math.min(1, Math.max(0.32, containerWidth / virtualWidth))

  const scrollToAnchor = (selector: string) => {
    const outer = frameOuterRef.current
    const canvas = canvasRef.current
    if (!outer || !canvas) return
    const id = selector.replace(/^#/, '')
    const el = id ? canvas.querySelector<HTMLElement>(`#${CSS.escape(id)}`) : null
    outer.scrollTo({ top: el ? el.offsetTop * scale : 0, behavior: 'smooth' })
  }

  return (
    <section className="admin-preview" aria-label="同屏实时预览">
      <div className="admin-preview__head">
        <div className="admin-preview__meta">
          <span className="admin-preview__badge">实时预览 · 所见即所得</span>
          <span className="admin-muted">输入或换图立即生效，发布前不影响线上访客</span>
        </div>

        <div className="admin-preview__controls">
          <div className="admin-preview__tabs" role="group" aria-label="切换预览频道">
            {SURFACE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`admin-chip ${activeSurface === opt.id ? 'admin-chip--active' : ''}`}
                onClick={() => setSurfaceOverride({ itemId: selectedId, surface: opt.id })}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="admin-preview__tabs" role="group" aria-label="切换预览视口">
            <button
              type="button"
              className={`admin-chip ${viewportMode === 'desktop' ? 'admin-chip--active' : ''}`}
              onClick={() => setViewportMode('desktop')}
            >
              桌面
            </button>
            <button
              type="button"
              className={`admin-chip ${viewportMode === 'mobile' ? 'admin-chip--active' : ''}`}
              onClick={() => setViewportMode('mobile')}
            >
              窄屏
            </button>
            <button
              type="button"
              className="admin-chip"
              onClick={() => scrollToAnchor(targetAnchor)}
              title="滚动到当前正在编辑的板块"
            >
              定位当前区
            </button>
          </div>
        </div>
      </div>

      <div
        className={`admin-preview__viewport ${viewportMode === 'mobile' ? 'admin-preview__viewport--mobile' : ''}`}
        ref={frameOuterRef}
      >
        <div
          className="admin-preview__scale-box"
          style={{
            width: `${virtualWidth * scale}px`,
            height: `${contentHeight * scale}px`,
          }}
        >
          <div
            ref={canvasRef}
            className="admin-preview__canvas"
            style={{
              width: `${virtualWidth}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            onClickCapture={(event) => {
              const target = event.target instanceof Element ? event.target.closest('a') : null
              if (!target) return
              const href = target.getAttribute('href') || ''
              event.preventDefault()
              if (href.startsWith('#')) scrollToAnchor(href)
            }}
          >
            <SiteContentContext.Provider value={siteContent}>
              {activeSurface === 'portal' ? (
                <Portal
                  initialChannel={selected?.channel === 'life' || selected?.channel === 'study' || selected?.channel === 'thoughts' ? selected.channel : 'tech'}
                  onSelect={(next) => setSurfaceOverride({ itemId: selectedId, surface: next })}
                  onClose={() => setSurfaceOverride({ itemId: selectedId, surface: defaultSurface(selected) })}
                />
              ) : (
                <div className="admin-preview__page">
                  <Nav
                    channel={activeSurface}
                    onChannelChange={(next) => setSurfaceOverride({ itemId: selectedId, surface: next })}
                    onOpenPortal={() => setSurfaceOverride({ itemId: selectedId, surface: 'portal' })}
                  />
                  {activeSurface === 'tech' && (
                    <>
                      <Hero />
                      <DovesBreak />
                      <Projects />
                      <About />
                    </>
                  )}
                  <Suspense fallback={<div className="channel-loading">正在渲染预览…</div>}>
                    {activeSurface === 'life' && <LifeView />}
                    {activeSurface === 'study' && <StudyView />}
                    {activeSurface === 'thoughts' && <ThoughtsView />}
                  </Suspense>
                  <Contact
                    channel={activeSurface}
                    receipt={null}
                    onReplay={() => scrollToAnchor('#top')}
                    onOpenPortal={() => setSurfaceOverride({ itemId: selectedId, surface: 'portal' })}
                  />
                </div>
              )}
            </SiteContentContext.Provider>
          </div>
        </div>
      </div>
    </section>
  )
}
