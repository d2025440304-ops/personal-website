import { useEffect, useState } from 'react'
import './Nav.css'

/**
 * 顶部导航
 * 平时透明，滚过首屏一小段后才出现纸色底和细线，不与首屏抢版面。
 */
function Nav() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <nav className={`nav ${scrolled ? 'nav--scrolled' : ''}`} aria-label="主导航">
      <div className="container nav__inner">
        <a className="nav__logo" href="#top">
          Dai
        </a>

        <ul className="nav__links">
          <li>
            <a href="#projects">项目</a>
          </li>
          <li>
            <a href="#about">关于</a>
          </li>
          <li>
            <a href="#contact">联系</a>
          </li>
        </ul>
      </div>
    </nav>
  )
}

export default Nav
