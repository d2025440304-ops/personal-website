import { useEffect, useState, type CSSProperties } from 'react'
import { CHANNELS, CHANNEL_ORDER, type ChannelId } from '../data/channels'
import './Nav.css'

type Props = {
  channel?: ChannelId
  onChannelChange?: (next: ChannelId) => void
  onOpenPortal?: () => void
}

/**
 * 顶部导航
 * 左：Dai；中：生活 / 学习 / 技术 / 感悟 四频道互切；
 * 右：当前频道页内章节锚点（桌面端）+ 门扉入口按钮。
 */
function detectActive(sectionIds: string[]): string | null {
  if (window.scrollY < 160) return null
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 40) {
    return sectionIds[sectionIds.length - 1] ?? null
  }
  const probe = window.innerHeight * 0.38
  for (let i = sectionIds.length - 1; i >= 0; i--) {
    const id = sectionIds[i]
    const el = document.getElementById(id)
    if (el && el.getBoundingClientRect().top <= probe) return id
  }
  return null
}

function Nav({ channel = 'tech', onChannelChange, onOpenPortal }: Props) {
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const sections = CHANNELS[channel].sections

  useEffect(() => {
    const ids = sections.map((s) => s.id)
    let raf = 0
    const update = () => {
      raf = 0
      const nextScrolled = window.scrollY > 40
      const nextActive = detectActive(ids)
      setScrolled((current) => current === nextScrolled ? current : nextScrolled)
      setActive((current) => current === nextActive ? current : nextActive)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [sections])

  useEffect(() => {
    if (!menuOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen])

  return (
    <nav
      className={`nav ${scrolled ? 'nav--scrolled' : ''} ${menuOpen ? 'nav--open' : ''}`}
      aria-label="主导航"
    >
      <div className="container nav__inner">
        <a className="nav__logo" href="#top">
          <img src="/images/avatar.webp" alt="" width="34" height="34" />
          Dai
        </a>

        {onChannelChange && (
          <div className="nav__channels" role="tablist" aria-label="切换频道">
            {CHANNEL_ORDER.map((id) => {
              const meta = CHANNELS[id]
              const isCurrent = id === channel
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  className={`nav__channel ${isCurrent ? 'nav__channel--active' : ''}`}
                  style={{ '--ch-hue': `var(${meta.hueVar})` } as CSSProperties}
                  onClick={() => {
                    setMenuOpen(false)
                    onChannelChange(id)
                  }}
                >
                  {meta.label}
                </button>
              )
            })}
          </div>
        )}

        <div className="nav__right">
          <ul className="nav__links">
            {sections.map((item) => {
              const isCurrent = active === item.id
              return (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className={isCurrent ? 'nav__link--active' : undefined}
                    aria-current={isCurrent ? 'location' : undefined}
                    onClick={() => setMenuOpen(false)}
                  >
                    {item.label}
                  </a>
                </li>
              )
            })}
          </ul>

          {onOpenPortal && (
            <button
              type="button"
              className="nav__portal"
              onClick={() => {
                setMenuOpen(false)
                onOpenPortal()
              }}
            >
              门扉
            </button>
          )}

          <button
            type="button"
            className="nav__menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="site-sections"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span>{menuOpen ? '收起' : '目录'}</span>
          </button>
        </div>
      </div>
      <div className="nav__mobile-links" id="site-sections" hidden={!menuOpen}>
        {sections.map((item) => (
          <a key={item.id} href={`#${item.id}`} onClick={() => setMenuOpen(false)}>
            {item.label}
          </a>
        ))}
        {onOpenPortal && (
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false)
              onOpenPortal()
            }}
          >
            切换入口
          </button>
        )}
      </div>
    </nav>
  )
}

export default Nav
