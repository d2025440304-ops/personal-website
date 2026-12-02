import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { CHANNELS, type ChannelId } from '../data/channels'
import type { GuestReceipt } from './chain'
import './Contact.css'

// 年份在模块级算一次，渲染过程保持纯净
const CURRENT_YEAR = new Date().getFullYear()

const EMAIL = 'd2025440304@gmail.com'
const SITE_REPO = 'https://github.com/d2025440304-ops/personal-website'

const LEDE_BY_CHANNEL: Record<ChannelId, string> = {
  life: '聊胶片和散步路线，或者就打个招呼——',
  study: '聊底层、路线和书单，或者就打个招呼——',
  tech: '聊技术、看代码，或者就打个招呼——',
  thoughts: '哪段话刚好对上了，或者就打个招呼——',
}

type Props = {
  channel?: ChannelId
  /** 本次进站挖出的访客区块凭证；若跳过或无记录则为 null */
  receipt: GuestReceipt | null
  /** 重新播放当前频道开场 */
  onReplay: () => void
  /** 回到四选一入口门扉 */
  onOpenPortal?: () => void
}

/**
 * 联系板块 + 页脚
 * 右栏用暗场玻璃展卡收束大号邮箱与胶囊操作按钮；
 * 页脚附上本站源码链接，以及重看当前开场与切换门扉入口。
 */
function Contact({ channel = 'tech', receipt, onReplay, onOpenPortal }: Props) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)
  const meta = CHANNELS[channel]

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const copyEmail = async () => {
    let ok = false
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(EMAIL)
        ok = true
      }
    } catch {
      ok = false
    }

    if (!ok) {
      const el = document.createElement('textarea')
      el.value = EMAIL
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      try {
        ok = document.execCommand('copy')
      } catch {
        ok = false
      }
      document.body.removeChild(el)
    }

    if (ok) {
      setCopied(true)
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => setCopied(false), 2200)
    }
  }

  const zeros = receipt ? (receipt.hash.match(/^0*/)?.[0] ?? '') : ''
  const shortRest = receipt ? receipt.hash.slice(zeros.length, zeros.length + 6) : ''

  return (
    <footer
      className="chapter contact"
      id="contact"
      style={{ '--contact-hue': `var(${meta.hueVar})` } as CSSProperties}
    >
      <img className="contact__doves" src="/covers/doves.webp" alt="" width="506" height="508" loading="lazy" decoding="async" />
      <div className="container chapter__grid">
        <div>
          <p className="idx-head"><span className="idx-num">03</span><span className="idx-slash">/</span><span className="idx-en">CONTACT</span></p>
          <h2 className="chapter__title">联系</h2>
        </div>

        <div className="contact__card">
          <p className="contact__lede">{LEDE_BY_CHANNEL[channel]}</p>

          <a className="contact__email" href={`mailto:${EMAIL}`}>
            <span>{EMAIL}</span>
          </a>

          <div className="contact__actions">
            <button
              type="button"
              className={`contact__pill contact__pill--primary ${copied ? 'contact__pill--done' : ''}`}
              onClick={copyEmail}
              aria-live="polite"
            >
              {copied ? '已复制邮箱' : '复制邮箱'}
            </button>

            <a className="contact__pill" href={`mailto:${EMAIL}`}>
              写邮件
            </a>

            <a
              className="contact__pill"
              href="https://github.com/d2025440304-ops"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub @d2025440304-ops
            </a>
          </div>
        </div>
      </div>

      <div className="container">
        <div className="contact__foot">
          <p className="contact__copy">
            © {CURRENT_YEAR} Dai。React + Vite 手搓，
            <a className="link" href={SITE_REPO} target="_blank" rel="noopener noreferrer">
              本站源码在 GitHub
            </a>
            。
          </p>

          <div className="contact__gate">
            {channel === 'tech' && receipt && (
              <span
                className="contact__receipt"
                title={`block #${receipt.index}  hash ${receipt.hash}  nonce ${receipt.nonce}  miner ${receipt.miner}`}
              >
                <span>#{receipt.index}</span>
                <span>
                  <span className="contact__zeros">{zeros}</span>
                  {shortRest}…
                </span>
                <span className="contact__miner">miner {receipt.miner}</span>
              </span>
            )}
            <button type="button" className="contact__replay" onClick={onReplay}>
              重看开场
            </button>
            {onOpenPortal && (
              <button type="button" className="contact__replay" onClick={onOpenPortal}>
                切换门扉
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Contact
