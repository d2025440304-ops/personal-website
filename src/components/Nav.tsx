import { useEffect, useState, type CSSProperties } from 'react'
import avatarImg from '../assets/avatar.webp'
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
        <a
          className="nav__logo"
          href="#top"
          onClick={(e) => {
            // #top 锚点只随 tech 频道的 Hero 渲染，这里统一改为脚本回顶，四个频道都有效
            e.preventDefault()
            window.scrollTo({ top: 0, behavior: 'instant' })
          }}
        >
          <img className="nav__avatar" src={avatarImg} alt="" width="26" height="26" />
          <span>Dai</span>
        </a>

        {onChannelChange && (
          <div className="nav__channels" role="group" aria-label="切换频道">
            {CHANNEL_ORDER.map((id) => {
              const meta = CHANNELS[id]
              const isCurrent = id === channel
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isCurrent}
                  className={`nav__channel ${isCurrent ? 'nav__channel--active' : ''}`}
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
              门扉
            </button>
          )}
        </div>
      </div>
    </nav>
  )
}

export default Nav
