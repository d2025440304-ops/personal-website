import { useEffect, useState, type CSSProperties } from 'react'
import avatarImg from '../assets/avatar.webp'
import { CHANNELS, CHANNEL_ORDER, type ChannelId } from '../data/channels'
import './Nav.css'

type Props = {
  channel?: ChannelId
  onChannelChange?: (next: ChannelId) => void
  onOpenPortal?: () => void
}

function detectActive(sectionIds: string[]): string | null {
  if (window.scrollY < 160) return null
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 40) {
    return sectionIds[sectionIds.length - 1] ?? null
  }

  const probe = window.innerHeight * 0.38
  for (let index = sectionIds.length - 1; index >= 0; index--) {
    const element = document.getElementById(sectionIds[index])
    if (element && element.getBoundingClientRect().top <= probe) return sectionIds[index]
  }
  return null
}

function Nav({ channel = 'tech', onChannelChange, onOpenPortal }: Props) {
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const sections = CHANNELS[channel].sections

  useEffect(() => {
    const ids = sections.map((section) => section.id)
    let raf = 0
    const update = () => {
      raf = 0
      setScrolled(window.scrollY > 40)
      setActive(detectActive(ids))
    }
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })

    return () => {
      if (raf) window.cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [sections])

  return (
    <nav className={`nav${scrolled ? ' nav--scrolled' : ''}`} aria-label="主导航">
      <div className="container nav__inner">
        <a className="nav__logo" href="#top">
          <img src={avatarImg} alt="Dai" />
          <span>Dai</span>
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
                  className={`nav__channel${isCurrent ? ' nav__channel--active' : ''}`}
                  style={{ '--ch-hue': `var(${meta.hueVar})` } as CSSProperties}
                  onClick={() => onChannelChange(id)}
                >
                  {meta.label}
                </button>
              )
            })}
          </div>
        )}

        <div className="nav__right">
          <ul className="nav__links">
            {sections.map((section) => {
              const isCurrent = active === section.id
              return (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className={isCurrent ? 'nav__link--active' : undefined}
                    aria-current={isCurrent ? 'location' : undefined}
                  >
                    {section.label}
                  </a>
                </li>
              )
            })}
          </ul>
          {onOpenPortal && (
            <button type="button" className="nav__portal" onClick={onOpenPortal}>
              门扉
            </button>
          )}
        </div>
      </div>
    </nav>
  )
}

export default Nav
