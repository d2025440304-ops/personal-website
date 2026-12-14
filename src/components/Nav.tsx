import { useEffect, useState, type CSSProperties } from 'react'
import avatarImg from '../assets/avatar.webp'
import { CHANNELS, CHANNEL_ORDER, type ChannelId } from '../data/channels'
import { safeImageSrc } from '../security/url'
import { useSiteContent } from './siteContentContext'
import { type InlineTarget } from './inlineEditContext'
import { EditableText } from './InlineEditable'
import { useTheme } from './theme'
import './Nav.css'

const SETTINGS_TARGET: InlineTarget = { kind: 'singleton', channel: 'tech', type: 'site_settings' }

type Props = {
  channel?: ChannelId
  onChannelChange?: (next: ChannelId) => void
  onOpenPortal?: () => void
}

/**
 * 顶部导航
 * 左：Dai；中：生活 / 学习 / 技术 / 感悟 四频道互切；
 * 右：当前频道页内章节锚点（桌面端）+ 白天 / 夜间切换 + 门扉入口按钮。
 * 频道互切不是 tab：四个频道各自是整页内容、不共享一个 tabpanel，
 * 所以用 group + aria-current 表达「当前频道」，而不是 tablist / aria-selected。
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
  const { tech } = useSiteContent()
  const settings = tech.settings
  const avatarSrc = safeImageSrc(tech.hero.avatarImage) || avatarImg
  const [theme, toggleTheme] = useTheme()
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const metaOverride = settings.channelMetas.find((m) => m.id === channel)
  const sections = metaOverride?.sections?.length ? metaOverride.sections : CHANNELS[channel].sections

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
        <a className="nav__logo" href="#top">
          <img className="nav__avatar" src={avatarSrc} alt="" width="26" height="26" />
          <span>
            <EditableText target={SETTINGS_TARGET} label="站点署名" field="brandName" value={settings.brandName || 'Dai'} />
          </span>
        </a>

        {onChannelChange && (
          <div className="nav__channels" role="group" aria-label="切换频道">
            {CHANNEL_ORDER.map((id) => {
              const baseMeta = CHANNELS[id]
              const customMeta = settings.channelMetas.find((m) => m.id === id)
              const label = customMeta?.label || baseMeta.label
              const isCurrent = id === channel
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`nav__channel ${isCurrent ? 'nav__channel--active' : ''}`}
                  style={{ '--ch-hue': `var(${baseMeta.hueVar})` } as CSSProperties}
                  onClick={() => onChannelChange(id)}
                >
                  {label}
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

          <button
            type="button"
            className="nav__theme"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? '切换到夜间模式' : '切换到白天模式'}
          >
            {theme === 'light' ? '夜间' : '白天'}
          </button>

          {onOpenPortal && (
            <button type="button" className="nav__portal" onClick={onOpenPortal}>
              <EditableText target={SETTINGS_TARGET} label="门扉入口文案" field="portalButtonLabel" value={settings.portalButtonLabel || '门扉'} />
            </button>
          )}
        </div>
      </div>
    </nav>
  )
}

export default Nav
