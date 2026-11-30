import { useState } from 'react'
import Gate from './components/Gate'
import Nav from './components/Nav'
import Hero from './components/Hero'
import About from './components/About'
import Projects from './components/Projects'
import Contact from './components/Contact'
import './App.css'

/**
 * 应用根组件
 *
 * 两段式：
 *   登录门（墨底）→ 主页（纸底），同一套色板的明暗反转
 * 入场状态存在 sessionStorage：同一个标签页重新打开不用再输一次，
 * 新开标签页则重新走一遍仪式。
 */

const KEY = 'dai.entered'

function App() {
  const [entered, setEntered] = useState(
    () => sessionStorage.getItem(KEY) === '1',
  )

  const enter = () => {
    sessionStorage.setItem(KEY, '1')
    setEntered(true)
  }

  if (!entered) {
    return <Gate onEnter={enter} />
  }

  return (
    <div className="site">
      <a className="skip-link" href="#main">
        跳到正文
      </a>
      <Nav />
      <main id="main">
        <Hero />
        <Projects />
        <About />
      </main>
      <Contact />
    </div>
  )
}

export default App
