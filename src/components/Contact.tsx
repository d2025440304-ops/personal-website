import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { CHANNELS, type ChannelId } from '../data/channels'
import type { GuestReceipt } from './chain'
import { safeHref, safeMailtoHref } from '../security/url'
import { copyText } from './clipboard'
import { useSiteContent } from './siteContentContext'
import { patchNestedField, type InlineTarget } from './inlineEditContext'
import { EditableText, InlineInspectButton } from './InlineEditable'
import './Contact.css'

const CONTACT_TARGET: InlineTarget = { kind: 'singleton', channel: 'tech', type: 'site_settings' }

// 年份在模块级算一次，渲染过程保持纯净
const CURRENT_YEAR = new Date().getFullYear()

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
 * 文案、邮箱、GitHub 与脚注入口均支持从后台站点配置实时替换。
 */
function Contact({ channel = 'tech', receipt, onReplay, onOpenPortal }: Props) {
  const { tech } = useSiteContent()
  const settings = tech.settings
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timerRef = useRef<number | null>(null)
  const meta = CHANNELS[channel]
  const email = settings.contactEmail || 'd2025440304@gmail.com'
  const mailtoHref = safeMailtoHref(email)
  const githubHref = safeHref(settings.githubUrl)
  const repoHref = safeHref(settings.siteRepoUrl)
  const lede = settings.contactLedes[channel] || '写邮件最快。'

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const copyEmail = async () => {
    const ok = await copyText(email)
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
        <div>
          <h2 className="chapter__title text-sheen">
            <EditableText target={CONTACT_TARGET} label="联系板块标题" field="contactTitle" value={settings.contactTitle || '联系'} />
          </h2>
          <InlineInspectButton target={CONTACT_TARGET} label="联系与页脚设置" />
        </div>

        <div className="contact__card">
          <p className="contact__lede">
            <EditableText
              target={CONTACT_TARGET}
              label="联系引导语"
              multiline
              value={lede}
              applyValue={patchNestedField('contactLedes', channel)}
            />
          </p>

          <a className="contact__email" href={mailtoHref}>
            <span className="text-sheen">
              <EditableText target={CONTACT_TARGET} label="联系邮箱" field="contactEmail" value={email} />
            </span>
          </a>

          <div className="contact__actions">
            <button
              type="button"
              className={`contact__pill contact__pill--primary ${copyState === 'copied' ? 'contact__pill--done' : ''}`}
              onClick={copyEmail}
            >
              <EditableText target={CONTACT_TARGET} label="复制按钮文案" field="contactCopyLabel" value={settings.contactCopyLabel || '复制邮箱'} />
            </button>
            <span className="contact__copy-status" role="status">
              {copyState === 'copied' ? '已复制邮箱' : copyState === 'failed' ? '复制失败，请手动选择' : ''}
            </span>

            <a className="contact__pill" href={mailtoHref}>
              <EditableText target={CONTACT_TARGET} label="写邮件按钮文案" field="contactMailLabel" value={settings.contactMailLabel || '写邮件'} />
            </a>

            {githubHref && (
              <a
                className="contact__pill"
                href={githubHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                <EditableText target={CONTACT_TARGET} label="GitHub 按钮文案" field="githubLabel" value={settings.githubLabel || 'GitHub'} />
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="container">
        <div className="contact__foot">
          <p className="contact__copy">
            © {CURRENT_YEAR} {settings.brandName || 'Dai'}。
            <EditableText target={CONTACT_TARGET} label="页脚说明" field="footerPrefix" value={settings.footerPrefix || '用 React 和 Vite 构建，'} />
            {repoHref && (
              <a className="link" href={repoHref} target="_blank" rel="noopener noreferrer">
                <EditableText target={CONTACT_TARGET} label="源码链接文案" field="siteRepoLabel" value={settings.siteRepoLabel || '本站源码在 GitHub'} />
              </a>
            )}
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
              {settings.replayLabel || '重看开场'}
            </button>
            {onOpenPortal && (
              <button type="button" className="contact__replay" onClick={onOpenPortal}>
                {settings.portalSwitchLabel || '切换门扉'}
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Contact
