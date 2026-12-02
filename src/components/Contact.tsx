import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { CHANNELS, type ChannelId } from '../data/channels'
import type { GuestReceipt } from './chain'
import './Contact.css'

// 年份在模块级算一次，渲染过程保持纯净
const CURRENT_YEAR = new Date().getFullYear()

const EMAIL = 'd2025440304@gmail.com'
const SITE_REPO = 'https://github.com/d2025440304-ops/personal-website'

const LEDE_BY_CHANNEL: Record<ChannelId, string> = {
  life: '胶片、散步路线、专辑，或者只是打个招呼，都欢迎写到邮箱。',
  study: '如果你也在啃系统、网络或算法，欢迎把问题、书单或笔记发来。',
  tech: '聊实现细节、提 issue，或者单纯打个招呼，写邮件最直接。',
  thoughts: '如果某段札记和你的经验相撞，欢迎写信继续这个话题。',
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
 * 联系板块 + 页脚 colophon
 * 大号宋体邮箱、直角行动按钮和全宽细线页脚；
 * 技术频道保留访客挖矿凭证的回连。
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

  /** 复制邮箱：优先 Clipboard API，失败时降级 execCommand，不成功则不假报完成 */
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
      className="contact"
      id="contact"
      style={{ '--contact-hue': `var(${meta.hueVar})` } as CSSProperties}
    >
      <div className="container contact__layout">
        <div className="contact__heading">
          <h2 className="chapter__title text-sheen">联系</h2>
          <p className="contact__index">05 · CONTACT</p>
        </div>

        <div className="contact__body">
          <p className="contact__lede">{LEDE_BY_CHANNEL[channel]}</p>

          <a className="contact__email" href={`mailto:${EMAIL}`}>
            {EMAIL}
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
            © {CURRENT_YEAR} Dai。用 React 和 Vite 构建，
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
