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

function loadInitialPhase(): Phase {
  try {
    // 带 ?space= 的分享/搜索深链直接进入对应频道，不被门扉拦截
    const param = new URLSearchParams(window.location.search).get('space')
    if (isChannelId(param)) return 'done'
  } catch {
    // ignore
  }
  return readStorage(KEY) === '1' ? 'done' : 'portal'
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
  const [phase, setPhase] = useState<Phase>(loadInitialPhase)
  const [receipt, setReceipt] = useState<GuestReceipt | null>(loadReceipt)
  const [gateRun, setGateRun] = useState(0)

  // 深链直达（初始 phase 为 done）也算「已入场」：立即记账，刷新或再次到访不再被门扉二次拦截
  useEffect(() => {
    if (loadInitialPhase() === 'done') writeStorage(KEY, '1')
  }, [])

  /** 门扉/幕布卸载后焦点会跌回 body；移到 main 上，键盘与读屏用户有明确起点 */
  const focusMain = useCallback(() => {
    requestAnimationFrame(() => {
      document.getElementById('main')?.focus({ preventScroll: true })
    })
  }, [])

  const selectFromPortal = useCallback((next: ChannelId) => {
    setChannel(next)
    writeStorage(CHANNEL_KEY, next)
    syncSpaceParam(next)
    setGateRun((n) => n + 1)
    setPhase('gate')
  }, [])

  const skipFromPortal = useCallback(
    (next: ChannelId) => {
      setChannel(next)
      writeStorage(CHANNEL_KEY, next)
      writeStorage(KEY, '1')
      syncSpaceParam(next)
      setGateRun((n) => n + 1)
      setPhase('done')
      focusMain()
    },
    [focusMain],
  )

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

  /** 幕布收起、开场组件卸载：进入频道空间并把焦点交还正文 */
  const finishGate = useCallback(() => {
    setPhase('done')
    focusMain()
  }, [focusMain])

  const switchChannel = useCallback((next: ChannelId) => {
    setChannel(next)
    writeStorage(CHANNEL_KEY, next)
    syncSpaceParam(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
    setGateRun((n) => n + 1)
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

  const hold = phase === 'portal' || phase === 'gate'

  return (
    <>
      <div className="site" data-intro={hold ? 'hold' : undefined} inert={hold}>
        <a className="skip-link" href="#main">
          跳到正文
        </a>
        <Nav channel={channel} onChannelChange={switchChannel} onOpenPortal={openPortal} />
        <main id="main" tabIndex={-1}>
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

      {phase === 'portal' && (
        <Portal initialChannel={channel} onSelect={selectFromPortal} onSkip={skipFromPortal} />
      )}

      {(phase === 'gate' || phase === 'lifting') && (
        <>
          {channel === 'tech' && (
            <Gate
              key={`gate-tech-${gateRun}`}
              onLift={liftTech}
              onDone={finishGate}
              onBackToPortal={openPortal}
            />
          )}
          {channel === 'life' && (
            <LifeGate
              key={`gate-life-${gateRun}`}
              onLift={liftSimple}
              onDone={finishGate}
              onBackToPortal={openPortal}
            />
          )}
          {channel === 'study' && (
            <StudyGate
              key={`gate-study-${gateRun}`}
              onLift={liftSimple}
              onDone={finishGate}
              onBackToPortal={openPortal}
            />
          )}
          {channel === 'thoughts' && (
            <ThoughtsGate
              key={`gate-thoughts-${gateRun}`}
              onLift={liftSimple}
              onDone={finishGate}
              onBackToPortal={openPortal}
            />
          )}
        </>
      )}
    </>
  )
}

export default App
