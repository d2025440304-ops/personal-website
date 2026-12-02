import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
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
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const sections = CHANNELS[channel].sections

  useEffect(() => {
    const ids = sections.map((s) => s.id)
    let raf = 0
    const update = () => {
      raf = 0
      setScrolled(window.scrollY > 40)
      setActive(detectActive(ids))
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

  return (
    <nav className={`nav ${scrolled ? 'nav--scrolled' : ''}`} aria-label="主导航">
      <div className="container nav__inner">
        <a className="nav__logo" href="#top" aria-label="Dai 回到顶部">
          <span className="nav__avatar" aria-hidden="true">
            <img src="/covers/portrait.webp" alt="" width="334" height="328" decoding="async" />
            <i />
          </span>
          <span className="nav__name">Dai</span>
        </a>

        {onChannelChange && (
          <div className="nav__channels" role="tablist" aria-label="切换频道">
            {CHANNEL_ORDER.map((id, index) => {
              const meta = CHANNELS[id]
              const isCurrent = id === channel
              const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
                let nextIndex: number | null = null
                if (event.key === 'ArrowRight') nextIndex = (index + 1) % CHANNEL_ORDER.length
                if (event.key === 'ArrowLeft') nextIndex = (index - 1 + CHANNEL_ORDER.length) % CHANNEL_ORDER.length
                if (event.key === 'Home') nextIndex = 0
                if (event.key === 'End') nextIndex = CHANNEL_ORDER.length - 1
                if (nextIndex === null) return
                event.preventDefault()
                const next = CHANNEL_ORDER[nextIndex]
                tabRefs.current[nextIndex]?.focus()
                onChannelChange(next)
              }
              return (
                <button
                  key={id}
                  ref={(element) => { tabRefs.current[index] = element }}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-controls="main"
                  tabIndex={isCurrent ? 0 : -1}
                  className={`nav__channel ${isCurrent ? 'nav__channel--active' : ''}`}
                  style={{ '--ch-hue': `var(${meta.hueVar})` } as CSSProperties}
                  onClick={() => onChannelChange(id)}
                  onKeyDown={onTabKeyDown}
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
                  >
                    {item.label}
                  </a>
                </li>
              )
            })}
          </ul>

          {onOpenPortal && (
            <button type="button" className="nav__portal" onClick={onOpenPortal}>
              换个门
            </button>
          )}
        </div>
      </div>
    </nav>
  )
}

export default Nav
