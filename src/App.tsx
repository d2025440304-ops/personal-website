import { useCallback, useState } from 'react'
import { isChannelId, type ChannelId } from './data/channels'
import Portal from './components/Portal'
import Gate from './components/Gate'
import type { GuestReceipt } from './components/chain'
import Nav from './components/Nav'
import Hero from './components/Hero'
import About from './components/About'
import Projects from './components/Projects'
import LifeView from './components/LifeView'
import StudyView from './components/StudyView'
import ThoughtsView from './components/ThoughtsView'
import Contact from './components/Contact'
import doves from './assets/void-doves.webp'
import './App.css'

/**
 * 应用根组件
 *
 * 首次访问直接播放技术频道的 P2P 区块门；其余频道不再使用同质开场。
 * 门扉被收敛为随时可唤出的纯文字索引层，频道切换发生在主站内部。
 */

const KEY = 'dai.entered'
const RECEIPT_KEY = 'dai.receipt'
const CHANNEL_KEY = 'dai.channel'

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

/** 首屏与项目档案之间的黑场白鸽过渡 */
function DovesBreak() {
  return (
    <section className="doves-break" id="doves" aria-label="黑场白鸽">
      <img src={doves} alt="黑场中飞过的两只白鸽" width="506" height="508" />
      <p>往下，是把东西做出来的记录。</p>
    </section>
  )
}

function App() {
  const [channel, setChannel] = useState<ChannelId>(loadInitialChannel)
  const [phase, setPhase] = useState<Phase>(() =>
    readStorage(KEY) === '1' ? 'done' : 'gate',
  )
  const [receipt, setReceipt] = useState<GuestReceipt | null>(loadReceipt)
  const [gateRun, setGateRun] = useState(0)
  const [portalOpen, setPortalOpen] = useState(false)

  const switchChannel = useCallback((next: ChannelId) => {
    setChannel(next)
    writeStorage(CHANNEL_KEY, next)
    syncSpaceParam(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
    setGateRun((n) => n + 1)
  }, [])

  const chooseFromPortal = useCallback(
    (next: ChannelId) => {
      writeStorage(KEY, '1')
      setPortalOpen(false)
      setPhase('done')
      switchChannel(next)
    },
    [switchChannel],
  )

  const closePortal = useCallback(
    (next: ChannelId) => {
      writeStorage(KEY, '1')
      setPortalOpen(false)
      setPhase('done')
      switchChannel(next)
    },
    [switchChannel],
  )

  const liftTech = useCallback((nextReceipt: GuestReceipt | null) => {
    writeStorage(KEY, '1')
    if (nextReceipt) {
      setReceipt(nextReceipt)
      writeStorage(RECEIPT_KEY, JSON.stringify(nextReceipt))
    }
    setPhase('lifting')
  }, [])

  const replayGate = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    setPortalOpen(false)
    setGateRun((n) => n + 1)
    setPhase('gate')
  }, [])

  const openPortal = useCallback(() => {
    setPortalOpen(true)
  }, [])

  const closePortalOverlay = useCallback(() => {
    setPortalOpen(false)
  }, [])

  // lifting（幕布上卷）期间也锁住主站：此时点导航会 gateRun++ 让重播中的门整个重挂
  const hold = phase !== 'done' || portalOpen

  return (
    <>
      <div className="site" data-intro={hold ? 'hold' : undefined} inert={hold}>
        <a className="skip-link" href="#main">
          跳到正文
        </a>
        <Nav channel={channel} onChannelChange={switchChannel} onOpenPortal={openPortal} />
        <main id="main">
          <div className="channel-swap" key={`${channel}-${gateRun}`}>
            {channel === 'tech' && (
              <>
                <Hero />
                <DovesBreak />
                <Projects />
                <About />
              </>
            )}
            {channel === 'life' && <LifeView />}
            {channel === 'study' && <StudyView />}
            {channel === 'thoughts' && <ThoughtsView />}
          </div>
        </main>
        <Contact
          channel={channel}
          receipt={receipt}
          onReplay={replayGate}
          onOpenPortal={openPortal}
        />
      </div>

      {portalOpen && (
        <Portal
          initialChannel={channel}
          onSelect={chooseFromPortal}
          onSkip={closePortal}
          onClose={closePortalOverlay}
        />
      )}

      {(phase === 'gate' || phase === 'lifting') && (
        <Gate
          key={`gate-${gateRun}`}
          onLift={liftTech}
          onDone={() => setPhase('done')}
          onBackToPortal={openPortal}
        />
      )}
    </>
  )
}

export default App
