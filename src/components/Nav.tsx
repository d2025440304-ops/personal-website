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
function detectActiveFromTops(targets: { id: string; top: number }[]): string | null {
  if (window.scrollY < 160) return null
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 40) {
    return targets[targets.length - 1]?.id ?? null
  }
  const probe = window.scrollY + window.innerHeight * 0.38
  for (let i = targets.length - 1; i >= 0; i--) {
    if (targets[i].top <= probe) return targets[i].id
  }
  return null
}

function Nav({ channel = 'tech', onChannelChange, onOpenPortal }: Props) {
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const sections = CHANNELS[channel].sections

  useEffect(() => {
    const ids = sections.map((s) => s.id)
    let targets: { id: string; top: number }[] = []
    let scrollRaf = 0
    let measureRaf = 0

    const update = () => {
      scrollRaf = 0
      setScrolled(window.scrollY > 40)
      setActive(detectActiveFromTops(targets))
    }

    // 滚动时只读缓存的文档坐标；布局本身只在尺寸或内容高度变化后重新测量
    const measure = () => {
      measureRaf = 0
      targets = ids.flatMap((id) => {
        const el = document.getElementById(id)
        return el ? [{ id, top: el.getBoundingClientRect().top + window.scrollY }] : []
      })
      update()
    }

    const scheduleMeasure = () => {
      if (!measureRaf) measureRaf = requestAnimationFrame(measure)
    }

    const onScroll = () => {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(update)
    }

    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', scheduleMeasure, { passive: true })
    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure)
    resizeObserver?.observe(document.body)

    return () => {
      cancelAnimationFrame(scrollRaf)
      cancelAnimationFrame(measureRaf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', scheduleMeasure)
      resizeObserver?.disconnect()
    }
  }, [sections])

  return (
    <nav className={`nav ${scrolled ? 'nav--scrolled' : ''}`} aria-label="主导航">
      <div className="container nav__inner">
        <a className="nav__logo" href="#top">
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
