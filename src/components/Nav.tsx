import { useEffect, useState } from 'react'
import './Nav.css'

/**
 * 顶部导航
 * 平时透明，滚过首屏一小段后才出现暗色磨砂底和细线；同时按滚动位置点亮当前所在章节。
 */

const SECTIONS = ['projects', 'about', 'contact'] as const
type SectionId = (typeof SECTIONS)[number]

const NAV_ITEMS: { id: SectionId; label: string }[] = [
  { id: 'projects', label: '项目' },
  { id: 'about', label: '关于' },
  { id: 'contact', label: '联系' },
]

function detectActive(): SectionId | null {
  if (window.scrollY < 160) return null
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 40) {
    return 'contact'
  }
  const probe = window.innerHeight * 0.38
  for (let i = SECTIONS.length - 1; i >= 0; i--) {
    const id = SECTIONS[i]
    const el = document.getElementById(id)
    if (el && el.getBoundingClientRect().top <= probe) return id
  }
  return null
}

function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState<SectionId | null>(null)

  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      setScrolled(window.scrollY > 40)
      setActive(detectActive())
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
  }, [])

  return (
    <nav className={`nav ${scrolled ? 'nav--scrolled' : ''}`} aria-label="主导航">
      <div className="container nav__inner">
        <a className="nav__logo" href="#top">
          Dai
        </a>

        <ul className="nav__links">
          {NAV_ITEMS.map((item) => {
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
      </div>
    </nav>
  )
}

export default Nav
