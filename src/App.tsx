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
 * 主页始终渲染在底层，入场终端是盖在上面的全屏幕布：
 *   gate    终端在场，主页不可交互，首屏动画暂停
 *   lifting 幕布上卷中，首屏标题跟着升起
 *   done    终端卸载
 * 入场状态存在 sessionStorage：同一个标签页刷新不再播放，新开标签页重新播一遍。
 */

const KEY = 'dai.entered'

type Phase = 'gate' | 'lifting' | 'done'

function App() {
  const [phase, setPhase] = useState<Phase>(() =>
    sessionStorage.getItem(KEY) === '1' ? 'done' : 'gate',
  )

  const lift = () => {
    sessionStorage.setItem(KEY, '1')
    setPhase('lifting')
  }

  return (
    <>
      <div className="site" data-intro={phase === 'gate' ? 'hold' : undefined} inert={phase === 'gate'}>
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

      {phase !== 'done' && <Gate onLift={lift} onDone={() => setPhase('done')} />}
    </>
  )
}

export default App
