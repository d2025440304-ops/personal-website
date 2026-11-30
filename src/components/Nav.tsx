import { useEffect, useState } from 'react'
import './Nav.css'

/**
 * 顶部导航
 * 浅色页面上的窄条：滚过一段距离才出现底色和细线，
 * 平时透明，不与首屏抢版面。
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
    <nav className={`nav ${scrolled ? 'nav--scrolled' : ''}`}>
      <div className="container nav__inner">
        <a className="nav__logo" href="#top">
          Dai
        </a>

        <ul className="nav__links">
          <li>
            <a href="#about">关于</a>
          </li>
          <li>
            <a href="#skills">技能</a>
          </li>
          <li>
            <a href="#projects">项目</a>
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
