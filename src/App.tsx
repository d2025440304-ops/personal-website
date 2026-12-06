import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { isChannelId, type ChannelId } from './data/channels'
import Portal from './components/Portal'
import Gate from './components/Gate'
import type { GuestReceipt } from './components/chain'
import Nav from './components/Nav'
import Hero from './components/Hero'
import About from './components/About'
import Projects from './components/Projects'
import Contact from './components/Contact'
import { useSiteContent } from './components/siteContentContext'
import { useInlineEdit, type InlineTarget } from './components/inlineEditContext'
import { EditableImageTrigger, EditableText } from './components/InlineEditable'
import doves from './assets/void-doves.webp'
import { safeImageSrc } from './security/url'
import './App.css'

// 非技术频道首屏用不到，拆成独立 chunk；技术频道与 Gate 保持同步加载
const LifeView = lazy(() => import('./components/LifeView'))
const StudyView = lazy(() => import('./components/StudyView'))
const ThoughtsView = lazy(() => import('./components/ThoughtsView'))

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

function loadInitialPhase(): Phase {
  try {
    // 带 ?space= 的分享/搜索深链直接进入对应频道，不被开场动画拦截
    const param = new URLSearchParams(window.location.search).get('space')
    if (isChannelId(param)) return 'done'
  } catch {
    // ignore
  }
  return readStorage(KEY) === '1' ? 'done' : 'gate'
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

const TECH_HERO_INLINE_TARGET: InlineTarget = { kind: 'singleton', channel: 'tech', type: 'hero' }

/** 首屏与项目档案之间的黑场白鸽过渡 */
export function DovesBreak() {
  const { tech } = useSiteContent()
  const inline = useInlineEdit()
  const quote = tech.hero.dovesQuote ?? '往下，是把东西做出来的记录。'
  const imageSrc = safeImageSrc(tech.hero.dovesImage) || doves
  return (
    <section className="doves-break" id="doves" aria-label="黑场白鸽" style={inline ? { position: 'relative' } : undefined}>
      <img src={imageSrc} alt="黑场中飞过的两只白鸽" width="506" height="508" />
      <EditableImageTrigger
        target={TECH_HERO_INLINE_TARGET}
        imageField="dovesImage"
        label="过渡图"
        hasCustomImage={Boolean(tech.hero.dovesImage?.trim())}
        mode="pill"
      />
      {(quote || inline) && (
        <p>
          <EditableText
            target={TECH_HERO_INLINE_TARGET}
            label="白鸽过渡语"
            field="dovesQuote"
            value={quote}
            placeholder="点击填写过渡引语"
          />
        </p>
      )}
    </section>
  )
}

function App() {
  const [channel, setChannel] = useState<ChannelId>(loadInitialChannel)
  const [phase, setPhase] = useState<Phase>(loadInitialPhase)
  const [receipt, setReceipt] = useState<GuestReceipt | null>(loadReceipt)
  const [gateRun, setGateRun] = useState(0)
  const [portalOpen, setPortalOpen] = useState(false)

  // 深链直达（初始 phase 为 done）也算「已入场」：刷新或再次到访不再被开场二次拦截
  useEffect(() => {
    if (loadInitialPhase() === 'done') writeStorage(KEY, '1')
  }, [])

  /** 开场幕布卸载后焦点会跌回 body；移到 main 上，键盘与读屏用户有明确起点 */
  const focusMain = useCallback(() => {
    requestAnimationFrame(() => {
      document.getElementById('main')?.focus({ preventScroll: true })
    })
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

  const chooseFromPortal = useCallback(
    (next: ChannelId) => {
      writeStorage(KEY, '1')
      setPortalOpen(false)
      setPhase('done')
      switchChannel(next)
      // 索引层卸载后焦点交还正文，不跌回 body
      focusMain()
    },
    [switchChannel, focusMain],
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

  const hold = phase === 'gate' || portalOpen

  return (
    <>
      <div className="site" data-intro={hold ? 'hold' : undefined} inert={hold}>
        <a className="skip-link" href="#main">
          跳到正文
        </a>
        <Nav channel={channel} onChannelChange={switchChannel} onOpenPortal={openPortal} />
        <main id="main" tabIndex={-1}>
          <div className="channel-swap" key={`${channel}-${gateRun}`}>
            {channel === 'tech' && (
              <>
                <Hero />
                <DovesBreak />
                <Projects />
                <About />
              </>
            )}
            <Suspense fallback={<div className="channel-loading" role="status">正在翻开这一页…</div>}>
              {channel === 'life' && <LifeView />}
              {channel === 'study' && <StudyView />}
              {channel === 'thoughts' && <ThoughtsView />}
            </Suspense>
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
          onClose={closePortalOverlay}
        />
      )}

      {(phase === 'gate' || phase === 'lifting') && (
        <Gate
          key={`gate-${gateRun}`}
          onLift={liftTech}
          onDone={finishGate}
          onBackToPortal={openPortal}
          suspended={portalOpen}
        />
      )}
    </>
  )
}

export default App
