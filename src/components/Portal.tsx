import { useCallback, useEffect, useRef, useState } from 'react'
import { CHANNELS, CHANNEL_ORDER, type ChannelId } from '../data/channels'
import doves from '../assets/void-doves.webp'
import { safeImageSrc } from '../security/url'
import { useSiteContent } from './siteContentContext'
import { patchChannelMetaField, type InlineTarget } from './inlineEditContext'
import { EditableText, InlineInspectButton } from './InlineEditable'
import { PhraseBreaks } from './PhraseBreaks'
import './Portal.css'

const PORTAL_SETTINGS_TARGET: InlineTarget = { kind: 'singleton', channel: 'tech', type: 'site_settings' }

type Props = {
  /** 默认高亮的频道 */
  initialChannel: ChannelId
  /** 选择并进入一个频道 */
  onSelect: (channel: ChannelId) => void
  /** 只关闭索引层，不改变频道 */
  onClose?: () => void
}

/**
 * 全屏频道索引
 * 不再是四张门扉卡片，而是一层纯文字目录；
 * 数字键 1–4 仍然可以快速切换。
 */
function Portal({ initialChannel, onSelect, onClose }: Props) {
  const { tech } = useSiteContent()
  const settings = tech.settings
  const portalTitle = settings.portalTitle || '选一扇门，走进不同的角落'
  const [focused, setFocused] = useState<ChannelId>(initialChannel)
  const rootRef = useRef<HTMLElement>(null)
  const rowRefs = useRef(new Map<ChannelId, HTMLButtonElement>())
  const close = useCallback(() => onClose?.(), [onClose])
  const dovesSrc = safeImageSrc(tech.hero.dovesImage) || doves
  const getMeta = (id: ChannelId) => settings.channelMetas.find((item) => item.id === id) ?? CHANNELS[id]

  // 对话框打开时把焦点交进来：主站此刻已 inert，键盘与读屏用户不必从 body 开始摸索
  useEffect(() => {
    rowRefs.current.get(initialChannel)?.focus({ preventScroll: true })
  }, [initialChannel])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      if (e.key === 'Tab') {
        const root = rootRef.current
        if (!root) return
        const focusables = [...root.querySelectorAll('button:not([disabled])')] as HTMLButtonElement[]
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        const active = document.activeElement
        // 对话框打开期间焦点首尾循环；焦点意外落到层外时也拉回层内
        if (e.shiftKey && (active === first || !root.contains(active))) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && (active === last || !root.contains(active))) {
          e.preventDefault()
          first.focus()
        }
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const idx = ['1', '2', '3', '4'].indexOf(e.key)
      if (idx !== -1) {
        e.preventDefault()
        onSelect(CHANNEL_ORDER[idx])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onSelect, close])

  return (
    <section ref={rootRef} className="portal" aria-label="频道索引" aria-modal="true" role="dialog">
      <img className="portal__doves" src={dovesSrc} alt="" width="506" height="508" aria-hidden="true" />

      <div className="container portal__inner">
        <header className="portal__top">
          <p className="portal__brand">
            <EditableText target={PORTAL_SETTINGS_TARGET} label="门扉眉标" field="portalBrand" value={settings.portalBrand || 'DBEXY.ME · INDEX'} />
          </p>
          <div>
            <InlineInspectButton target={PORTAL_SETTINGS_TARGET} label="全局设置" />
            <button type="button" className="portal__close" onClick={close}>
              关闭
            </button>
          </div>
        </header>

        <div className="portal__head">
          <h1 className="portal__title phrase-break">
            <EditableText target={PORTAL_SETTINGS_TARGET} label="门扉主标题" field="portalTitle" value={portalTitle}>
              <PhraseBreaks text={portalTitle} />
            </EditableText>
          </h1>
          <p className="portal__sub">
            <EditableText
              target={PORTAL_SETTINGS_TARGET}
              label="门扉副标题"
              field="portalSub"
              multiline
              value={settings.portalSub || '四个频道，各有各的开场。先走哪扇，你说了算。'}
            />
          </p>
        </div>

        <div className="portal__list">
          {CHANNEL_ORDER.map((id) => {
            const meta = getMeta(id)
            const isCurrent = focused === id
            return (
              <button
                key={id}
                type="button"
                ref={(el) => {
                  if (el) rowRefs.current.set(id, el)
                  else rowRefs.current.delete(id)
                }}
                className={`portal__row ${isCurrent ? 'portal__row--active' : ''}`}
                onMouseEnter={() => setFocused(id)}
                onFocus={() => setFocused(id)}
                onClick={() => onSelect(id)}
              >
                <span className="portal__num">{meta.index}</span>
                <span className="portal__label">
                  <EditableText
                    target={PORTAL_SETTINGS_TARGET}
                    label={`${meta.label}频道名称`}
                    value={meta.label}
                    applyValue={patchChannelMetaField(id, 'label')}
                  />
                </span>
                <span className="portal__desc">
                  <EditableText
                    target={PORTAL_SETTINGS_TARGET}
                    label={`${meta.label}频道描述`}
                    value={meta.portalDesc}
                    applyValue={patchChannelMetaField(id, 'portalDesc')}
                  />
                </span>
                <span className="portal__arrow" aria-hidden="true">
                  ↗
                </span>
              </button>
            )
          })}
        </div>

        <div className="portal__foot">
          <p className="portal__hint">
            <EditableText target={PORTAL_SETTINGS_TARGET} label="门扉底部提示" field="portalHint" value={settings.portalHint || '点一行进入，或按数字键 1–4 快速切换'} />
          </p>
          <button type="button" className="portal__skip" onClick={() => onSelect(focused)}>
            直接进入{getMeta(focused).label}
          </button>
        </div>
      </div>
    </section>
  )
}

export default Portal
