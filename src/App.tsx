import { useCallback, useState } from 'react'
import Gate from './components/Gate'
import type { GuestReceipt } from './components/chain'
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
 * 入场状态与本次挖出的区块凭证存在 sessionStorage：
 * 同一个标签页刷新不再重复播放，但可以从页脚随时重看开场。
 */

const KEY = 'dai.entered'
const RECEIPT_KEY = 'dai.receipt'

type Phase = 'gate' | 'lifting' | 'done'

function readStorage(key: string): string | null {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
  } catch {
    // 隐私模式或禁用存储时忽略
  }
}

function loadReceipt(): GuestReceipt | null {
  const raw = readStorage(RECEIPT_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<GuestReceipt>
    if (
      typeof parsed.index === 'number' &&
      typeof parsed.hash === 'string' &&
      typeof parsed.nonce === 'number' &&
      typeof parsed.miner === 'string' &&
      typeof parsed.bits === 'number'
    ) {
      return parsed as GuestReceipt
    }
  } catch {
    // 损坏的数据直接丢弃
  }
  return null
}

function App() {
  const [phase, setPhase] = useState<Phase>(() =>
    readStorage(KEY) === '1' ? 'done' : 'gate',
  )
  const [receipt, setReceipt] = useState<GuestReceipt | null>(loadReceipt)
  const [gateRun, setGateRun] = useState(0)

  const lift = useCallback((nextReceipt: GuestReceipt | null) => {
    writeStorage(KEY, '1')
    if (nextReceipt) {
      setReceipt(nextReceipt)
      writeStorage(RECEIPT_KEY, JSON.stringify(nextReceipt))
    }
    setPhase('lifting')
  }, [])

  const replayGate = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    setGateRun((n) => n + 1)
    setPhase('gate')
  }, [])

  return (
    <>
      <div className="site" data-intro={phase === 'gate' ? 'hold' : undefined} inert={phase === 'gate'}>
        <a className="skip-link" href="#main">
          跳到正文
        </a>
        <Nav />
        <main id="main">
          <Hero key={gateRun} />
          <Projects />
          <About />
        </main>
        <Contact receipt={receipt} onReplay={replayGate} />
      </div>

      {phase !== 'done' && (
        <Gate key={gateRun} onLift={lift} onDone={() => setPhase('done')} />
      )}
    </>
  )
}

export default App
