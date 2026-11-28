import { useEffect, useState } from 'react'
import './Nav.css'

/**
 * 顶部导航栏
 * 滚动时添加毛玻璃背景，锚点跳转各板块
 */
function Nav() {
  // 记录页面是否滚动过，控制导航栏背景显隐
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })
    // 组件卸载时移除监听，防止内存泄漏
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <nav className={`nav ${scrolled ? 'nav-scrolled' : ''}`}>
      <div className="container nav-inner">
        <a href="#top" className="nav-logo">
          <span className="nav-logo-prompt">$</span> dai<span className="nav-cursor">_</span>
        </a>
        <ul className="nav-links">
          <li><a href="#about">关于</a></li>
          <li><a href="#skills">技能</a></li>
          <li><a href="#projects">项目</a></li>
          <li><a href="#contact">联系</a></li>
        </ul>
      </div>
    </nav>
  )
}

export default Nav
