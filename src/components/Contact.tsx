import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { CHANNELS, type ChannelId } from '../data/channels'
import type { GuestReceipt } from './chain'
import { copyText } from './clipboard'
import './Contact.css'

// 年份在模块级算一次，渲染过程保持纯净
const CURRENT_YEAR = new Date().getFullYear()

const EMAIL = 'd2025440304@gmail.com'
const SITE_REPO = 'https://github.com/d2025440304-ops/personal-website'

const LEDE_BY_CHANNEL: Record<ChannelId, string> = {
  life: '聊胶片、散步路线，或者随便打个招呼——写邮件最快。',
  study: '想交流系统底层、学习路线或书单，写邮件最快。',
  tech: '聊项目和代码——写邮件最快。',
  thoughts: '如果某段话刚好引起共鸣，或者只是打个招呼，写邮件最快。',
}

type Props = {
  channel?: ChannelId
  /** 本次进站挖出的访客区块凭证；若跳过或无记录则为 null */
  receipt: GuestReceipt | null
  /** 重新播放当前频道开场 */
  onReplay: () => void
  /** 打开纯文字频道索引层 */
  onOpenPortal?: () => void
}

/**
 * 联系板块 + 页脚
 * 右栏用黑场档案卡收束大号邮箱与胶囊操作按钮；
 * 页脚附上本站源码链接，以及重看开场与切换频道索引入口。
 */
function Contact({ channel = 'tech', receipt, onReplay, onOpenPortal }: Props) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timerRef = useRef<number | null>(null)
  const meta = CHANNELS[channel]

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const copyEmail = async () => {
    const ok = await copyText(EMAIL)
    setCopyState(ok ? 'copied' : 'failed')
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setCopyState('idle'), 2200)
  }

  const zeros = receipt ? (receipt.hash.match(/^0*/)?.[0] ?? '') : ''
  const shortRest = receipt ? receipt.hash.slice(zeros.length, zeros.length + 6) : ''

  return (
    <footer
      className="chapter contact"
      id="contact"
      style={{ '--contact-hue': `var(${meta.hueVar})` } as CSSProperties}
    >
      <div className="container chapter__grid">
        <h2 className="chapter__title text-sheen">联系</h2>

        <div className="contact__card">
          <p className="contact__lede">{LEDE_BY_CHANNEL[channel]}</p>

          <a className="contact__email" href={`mailto:${EMAIL}`}>
            <span className="text-sheen">{EMAIL}</span>
          </a>

          <div className="contact__actions">
            <button
              type="button"
              className={`contact__pill contact__pill--primary ${copyState === 'copied' ? 'contact__pill--done' : ''}`}
              onClick={copyEmail}
            >
              复制邮箱
            </button>
            <span className="contact__copy-status" role="status">
              {copyState === 'copied' ? '已复制邮箱' : copyState === 'failed' ? '复制失败，请手动选择' : ''}
            </span>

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
              <details className="contact__receipt">
                <summary aria-label={`展开区块 ${receipt.index} 完整凭证`}>
                  <span>#{receipt.index}</span>
                  <span>
                    <span className="contact__zeros">{zeros}</span>
                    {shortRest}…
                  </span>
                  <span className="contact__miner">miner {receipt.miner}</span>
                  <span className="contact__receipt-toggle" aria-hidden="true" />
                </summary>
                <div className="contact__receipt-full">
                  <span>block #{receipt.index}</span>
                  <code>hash {receipt.hash}</code>
                  <span>nonce {receipt.nonce}</span>
                  <span>miner {receipt.miner}</span>
                </div>
              </details>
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
