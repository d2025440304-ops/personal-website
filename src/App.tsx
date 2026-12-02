import { useCallback, useEffect, useState } from 'react'
import { isChannelId, type ChannelId } from './data/channels'
import Portal from './components/Portal'
import Gate from './components/Gate'
import LifeGate from './components/LifeGate'
import StudyGate from './components/StudyGate'
import ThoughtsGate from './components/ThoughtsGate'
import type { GuestReceipt } from './components/chain'
import Nav from './components/Nav'
import Hero from './components/Hero'
import About from './components/About'
import Projects from './components/Projects'
import LifeView from './components/LifeView'
import StudyView from './components/StudyView'
import ThoughtsView from './components/ThoughtsView'
import Contact from './components/Contact'
import './App.css'

/**
 * 应用根组件
 *
 * 首次访问进入四选一入口门扉（生活 / 学习 / 技术 / 感悟）：
 *   portal  四选一门扉盖在最上方
 *   gate    选中方向后播放对应专属开场动画
 *   lifting 幕布沿中线裂缝掀开
 *   done    进入对应频道空间；顶部导航可随时互切或回到门扉
 */

const KEY = 'dai.entered'
const RECEIPT_KEY = 'dai.receipt'
const CHANNEL_KEY = 'dai.channel'

type Phase = 'portal' | 'gate' | 'lifting' | 'done'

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

function syncSpaceParam(ch: ChannelId) {
  try {
    const url = new URL(window.location.href)
    url.searchParams.set('space', ch)
    window.history.replaceState(null, '', url)
  } catch {
    // 忽略异常环境
  }
}

function loadInitialChannel(): ChannelId {
  try {
    const param = new URLSearchParams(window.location.search).get('space')
    if (isChannelId(param)) return param
  } catch {
    // ignore
  }
  const saved = readStorage(CHANNEL_KEY)
  return isChannelId(saved) ? saved : 'tech'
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
  const [channel, setChannel] = useState<ChannelId>(loadInitialChannel)
  const [phase, setPhase] = useState<Phase>(() =>
    readStorage(KEY) === '1' ? 'done' : 'portal',
  )
  const [receipt, setReceipt] = useState<GuestReceipt | null>(loadReceipt)
  const [gateRun, setGateRun] = useState(0)
  const [wipeRun, setWipeRun] = useState(0)

  const selectFromPortal = useCallback((next: ChannelId) => {
    setChannel(next)
    writeStorage(CHANNEL_KEY, next)
    syncSpaceParam(next)
    setGateRun((n) => n + 1)
    setPhase('gate')
  }, [])

  const skipFromPortal = useCallback((next: ChannelId) => {
    setChannel(next)
    writeStorage(CHANNEL_KEY, next)
    writeStorage(KEY, '1')
    syncSpaceParam(next)
    setGateRun((n) => n + 1)
    setPhase('done')
  }, [])

  const liftTech = useCallback((nextReceipt: GuestReceipt | null) => {
    writeStorage(KEY, '1')
    if (nextReceipt) {
      setReceipt(nextReceipt)
      writeStorage(RECEIPT_KEY, JSON.stringify(nextReceipt))
    }
    setPhase('lifting')
  }, [])

  const liftSimple = useCallback(() => {
    writeStorage(KEY, '1')
    setPhase('lifting')
  }, [])

  const switchChannel = useCallback((next: ChannelId) => {
    setChannel(next)
    writeStorage(CHANNEL_KEY, next)
    syncSpaceParam(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
    setGateRun((n) => n + 1)
    setWipeRun((n) => n + 1)
  }, [])

  const replayGate = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    setGateRun((n) => n + 1)
    setPhase('gate')
  }, [])

  const openPortal = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    setPhase('portal')
  }, [])

  useEffect(() => {
    if (!wipeRun) return
    const timer = window.setTimeout(() => setWipeRun(0), 420)
    return () => window.clearTimeout(timer)
  }, [wipeRun])

  const hold = phase === 'portal' || phase === 'gate'

  return (
    <>
      <div className="site" data-intro={hold ? 'hold' : undefined} inert={hold}>
        <a className="skip-link" href="#main">
          跳到正文
        </a>
        <Nav channel={channel} onChannelChange={switchChannel} onOpenPortal={openPortal} />
        <main id="main">
          {channel === 'tech' && (
            <>
              <Hero key={`tech-${gateRun}`} />
              <Projects />
              <About />
            </>
          )}
          {channel === 'life' && <LifeView key={`life-${gateRun}`} />}
          {channel === 'study' && <StudyView key={`study-${gateRun}`} />}
          {channel === 'thoughts' && <ThoughtsView key={`thoughts-${gateRun}`} />}
        </main>
        <Contact
          channel={channel}
          receipt={receipt}
          onReplay={replayGate}
          onOpenPortal={openPortal}
        />
      </div>

      {wipeRun > 0 && <div key={wipeRun} className="channel-wipe channel-wipe--run" aria-hidden="true" />}

      {phase === 'portal' && (
        <Portal initialChannel={channel} onSelect={selectFromPortal} onSkip={skipFromPortal} />
      )}

      {(phase === 'gate' || phase === 'lifting') && (
        <>
          {channel === 'tech' && (
            <Gate
              key={`gate-tech-${gateRun}`}
              onLift={liftTech}
              onDone={() => setPhase('done')}
              onBackToPortal={openPortal}
            />
          )}
          {channel === 'life' && (
            <LifeGate
              key={`gate-life-${gateRun}`}
              onLift={liftSimple}
              onDone={() => setPhase('done')}
              onBackToPortal={openPortal}
            />
          )}
          {channel === 'study' && (
            <StudyGate
              key={`gate-study-${gateRun}`}
              onLift={liftSimple}
              onDone={() => setPhase('done')}
              onBackToPortal={openPortal}
            />
          )}
          {channel === 'thoughts' && (
            <ThoughtsGate
              key={`gate-thoughts-${gateRun}`}
              onLift={liftSimple}
              onDone={() => setPhase('done')}
              onBackToPortal={openPortal}
            />
          )}
        </>
      )}
    </>
  )
}

export default App
