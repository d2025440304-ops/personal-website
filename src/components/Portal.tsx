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

/**
 * 全屏频道索引
 * 不再是四张门扉卡片，而是一层纯文字目录；
 * 数字键 1–4 仍然可以快速切换。
 */
function Portal({ initialChannel, onSelect, onSkip, onClose }: Props) {
  const [focused, setFocused] = useState<ChannelId>(initialChannel)
  const close = useCallback(() => onClose?.(), [onClose])
  const activeRowRef = useRef<HTMLButtonElement>(null)

  // 索引层打开时把焦点交给当前频道行；关闭后归还给唤出它的元素
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null
    activeRowRef.current?.focus()
    return () => prevFocus?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.isComposing || e.repeat) return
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
    <section className="portal" aria-label="频道索引" aria-modal="true" role="dialog">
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

        <ul className="portal__list">
          {CHANNEL_ORDER.map((id) => {
            const meta = CHANNELS[id]
            const isCurrent = focused === id
            return (
              <li key={id}>
                <button
                  type="button"
                  ref={isCurrent ? activeRowRef : undefined}
                  className={`portal__row ${isCurrent ? 'portal__row--active' : ''}`}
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
              </li>
            )
          })}
        </ul>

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
