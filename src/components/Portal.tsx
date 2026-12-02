import { useEffect, useState, type CSSProperties } from 'react'
import { CHANNELS, CHANNEL_ORDER, type ChannelId } from '../data/channels'
import './Portal.css'

type Props = {
  /** 默认高亮/直接进入的目标频道 */
  initialChannel: ChannelId
  /** 选择某个方向，播放该方向的专属开场动画 */
  onSelect: (channel: ChannelId) => void
  /** 直接跳过门扉与动画，进入当前焦点频道 */
  onSkip: (channel: ChannelId) => void
}

/** 各频道极简几何徽标 */
function PortalGlyph({ channel }: { channel: ChannelId }) {
  if (channel === 'life') {
    return (
      <svg className="portal__glyph" viewBox="0 0 28 28" aria-hidden="true">
        <rect x="3.5" y="5.5" width="21" height="17" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="14" cy="14" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="20.2" cy="9.4" r="1" fill="currentColor" />
      </svg>
    )
  }
  if (channel === 'study') {
    return (
      <svg className="portal__glyph" viewBox="0 0 28 28" aria-hidden="true">
        <circle cx="7.5" cy="9" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="20.5" cy="8" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="14" cy="20" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M9.6 10.2 12.6 17.8M18.6 9.8 15.2 17.7M9.9 8.7l8.2-.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    )
  }
  if (channel === 'tech') {
    return (
      <svg className="portal__glyph" viewBox="0 0 28 28" aria-hidden="true">
        <polygon points="14,3.5 23.5,8.8 23.5,19.2 14,24.5 4.5,19.2 4.5,8.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M4.5 8.8 14 14l9.5-5.2M14 14v10.5" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <svg className="portal__glyph" viewBox="0 0 28 28" aria-hidden="true">
      <circle cx="14" cy="14" r="3" fill="currentColor" />
      <circle cx="14" cy="14" r="6.8" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.78" />
      <circle cx="14" cy="14" r="10.6" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.44" />
    </svg>
  )
}

/**
 * 四选一入口门扉
 * 首次访问时盖在最上方，提供「生活 / 学习 / 技术 / 感悟」四扇门；
 * 选中任意一扇门后触发对应专属 60fps Canvas 开场动画。
 */
function Portal({ initialChannel, onSelect, onSkip }: Props) {
  const [focused, setFocused] = useState<ChannelId>(initialChannel)

  // 数字键 1–4 快捷选择对应方向
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const idx = ['1', '2', '3', '4'].indexOf(e.key)
      if (idx !== -1) {
        e.preventDefault()
        onSelect(CHANNEL_ORDER[idx])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onSelect])

  const activeHue = `var(${CHANNELS[focused].hueVar})`

  return (
    <section
      className="portal"
      aria-label="选择进入方向"
      style={{ '--portal-hue': activeHue } as CSSProperties}
    >
      <div className="portal__art" aria-hidden="true">
        <img
          className="portal__roof"
          src="/images/asen-rooftop.webp"
          alt=""
          width="1192"
          height="1164"
          decoding="async"
        />
        <div className="portal__doves art-strip" />
      </div>
      <div className="portal__light" aria-hidden="true" />
      <div className="portal__grid-bg" aria-hidden="true" />

      <div className="container portal__inner">
        <header className="portal__top">
          <p className="portal__brand">
            <span className="portal__dot" aria-hidden="true" />
            <span>DBEXY.ME · 个人展厅</span>
          </p>
          <button
            type="button"
            className="portal__skip"
            onClick={() => onSkip(focused)}
          >
            直接进入{CHANNELS[focused].label}
          </button>
        </header>

        <div className="portal__head">
          <h1 className="portal__title text-sheen">四扇门，四种节奏。</h1>
          <p className="portal__sub">
            生活、学习、技术与感悟各自独立成片；进入后也可以随时从顶部切换。
          </p>
        </div>

        <div className="portal__grid" role="list">
          {CHANNEL_ORDER.map((id) => {
            const meta = CHANNELS[id]
            const isCurrent = focused === id
            return (
              <button
                key={id}
                type="button"
                role="listitem"
                className={`portal__card ${isCurrent ? 'portal__card--active' : ''}`}
                style={{ '--card-hue': `var(${meta.hueVar})` } as CSSProperties}
                onMouseEnter={() => setFocused(id)}
                onFocus={() => setFocused(id)}
                onClick={() => onSelect(id)}
              >
                <div className="portal__card-top">
                  <span className="portal__num">
                    {meta.index} · {meta.en}
                  </span>
                  <PortalGlyph channel={id} />
                </div>

                <h2 className="portal__card-title">{meta.label}</h2>
                <p className="portal__card-desc">{meta.portalDesc}</p>

                <div className="portal__card-foot">
                  <span className="portal__tag">{meta.gateTag}</span>
                  <span className="portal__arrow" aria-hidden="true">
                    进入 →
                  </span>
                </div>
              </button>
            )
          })}
        </div>

        <p className="portal__hint" aria-hidden="true">
          点击任意门扉观看开场，或按数字键 1–4 快速进入
        </p>
      </div>
    </section>
  )
}

export default Portal
