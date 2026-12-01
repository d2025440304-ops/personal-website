import { useEffect, useRef, useState } from 'react'
import type { GuestReceipt } from './chain'
import './Contact.css'

// 年份在模块级算一次，渲染过程保持纯净
const CURRENT_YEAR = new Date().getFullYear()

const EMAIL = 'd2025440304@gmail.com'
const SITE_REPO = 'https://github.com/d2025440304-ops/personal-website'

type Props = {
  /** 本次进站挖出的访客区块凭证；若跳过或无记录则为 null */
  receipt: GuestReceipt | null
  /** 重新播放开场网络与挖矿 */
  onReplay: () => void
}

/**
 * 联系板块 + 页脚
 * 右栏用暗场玻璃展卡收束大号邮箱与胶囊操作按钮；
 * 页脚附上本站源码链接，以及本次进站挖出的区块凭证与重看入口。
 */
function Contact({ receipt, onReplay }: Props) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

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
    <footer className="chapter contact" id="contact">
      <div className="container chapter__grid">
        <h2 className="chapter__title text-sheen">联系</h2>

        <div className="contact__card">
          <p className="contact__lede">想聊技术、看代码，或者只是打个招呼，写邮件最快。</p>

          <a className="contact__email" href={`mailto:${EMAIL}`}>
            <span className="text-sheen">{EMAIL}</span>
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
            {receipt && (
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
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Contact
