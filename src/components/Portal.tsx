import { useCallback, useEffect, useRef, useState } from 'react'
import { CHANNELS, CHANNEL_ORDER, type ChannelId } from '../data/channels'
import doves from '../assets/void-doves.webp'
import './Portal.css'

type Props = {
  /** 默认高亮的频道 */
  initialChannel: ChannelId
  /** 选择并进入一个频道 */
  onSelect: (channel: ChannelId) => void
  /** 关闭索引并进入指定频道（保留给旧入口契约） */
  onSkip: (channel: ChannelId) => void
  /** 只关闭索引层，不改变频道 */
  onClose?: () => void
}

/** 对话框内可被 Tab 命中的元素，按文档顺序 */
function focusableIn(root: HTMLElement | null): HTMLElement[] {
  if (!root) return []
  return [
    ...root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ]
}

/**
 * 全屏频道索引
 * 不再是四张门扉卡片，而是一层纯文字目录；
 * 数字键 1–4 仍然可以快速切换。
 */
function Portal({ initialChannel, onSelect, onSkip, onClose }: Props) {
  const [focused, setFocused] = useState<ChannelId>(initialChannel)
  const rowRefs = useRef(new Map<ChannelId, HTMLButtonElement>())
  const dialogRef = useRef<HTMLElement>(null)
  const close = useCallback(() => onClose?.(), [onClose])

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
      // Tab 在对话框内循环：背景此刻已 inert，落到文档外的焦点会直奔浏览器地址栏
      if (e.key === 'Tab') {
        const focusables = focusableIn(dialogRef.current)
        if (focusables.length === 0) return
        const first = focusables[0]
        const lastEl = focusables[focusables.length - 1]
        const active = document.activeElement
        if (!e.shiftKey && active === lastEl) {
          e.preventDefault()
          first.focus()
        } else if (e.shiftKey && (active === first || active === dialogRef.current)) {
          e.preventDefault()
          lastEl.focus()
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
    <section ref={dialogRef} className="portal" aria-label="频道索引" aria-modal="true" role="dialog">
      <img className="portal__doves" src={doves} alt="" width="506" height="508" aria-hidden="true" />

      <div className="container portal__inner">
        <header className="portal__top">
          <p className="portal__brand">DBEXY.ME · INDEX</p>
          <button type="button" className="portal__close" onClick={close}>
            关闭
          </button>
        </header>

        <div className="portal__head">
          <h1 className="portal__title">选一扇门，走进不同的角落</h1>
          <p className="portal__sub">四个频道，各有各的开场。先走哪扇，你说了算。</p>
        </div>

        <div className="portal__list">
          {CHANNEL_ORDER.map((id) => {
            const meta = CHANNELS[id]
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
                // 名字由行内可见文字自己给：不要用 aria-label 缩写，
                // 否则违反 WCAG 2.5.3（可见标签必须出现在可访问名字里）
                onMouseEnter={() => setFocused(id)}
                onFocus={() => setFocused(id)}
                onClick={() => onSelect(id)}
              >
                <span className="portal__num">{meta.index}</span>
                <span className="portal__label">{meta.label}</span>
                <span className="portal__desc">{meta.portalDesc}</span>
                <span className="portal__arrow" aria-hidden="true">
                  ↗
                </span>
              </button>
            )
          })}
        </div>

        <div className="portal__foot">
          <p className="portal__hint">点一行进入，或按数字键 1–4 快速切换</p>
          <button type="button" className="portal__skip" onClick={() => onSkip(focused)}>
            直接进入{CHANNELS[focused].label}
          </button>
        </div>
      </div>
    </section>
  )
}

export default Portal
