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

/**
 * 四选一入口门扉
 * 首次访问时盖在最上方，提供「生活 / 学习 / 技术 / 感悟」四扇门；
 * 选中任意一扇门后进入对应频道的专属开场体验。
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
      role="dialog"
      aria-modal="true"
      aria-label="选择进入方向"
      style={{ '--portal-hue': activeHue } as CSSProperties}
    >
      <div className="portal__light" aria-hidden="true" />
      <div className="portal__grid-bg" aria-hidden="true" />

      <div className="container portal__inner">
        <header className="portal__top">
          <p className="portal__brand">
            <img src="/images/avatar.webp" alt="" width="34" height="34" />
            <span>Dai / 个人主页</span>
          </p>
          <button
            type="button"
            className="portal__skip"
            onClick={() => onSkip(focused)}
          >
            直接进入{CHANNELS[focused].label}
          </button>
        </header>

        <div className="portal__main">
          <div className="portal__art" aria-hidden="true">
            <img className="portal__art-roof" src="/images/rooftop.webp" alt="" />
            <img className="portal__art-birds" src="/images/doves.webp" alt="" />
            <span className="portal__art-label">01 / 04</span>
          </div>

          <div className="portal__content">
            <div className="portal__head">
              <p className="portal__eyebrow">PERSONAL INDEX <span>01 — 04</span></p>
              <h1 className="portal__title">选一个方向，慢慢看。</h1>
              <p className="portal__sub">
                项目、学习、生活和随笔。四个入口，内容各自独立。
              </p>
            </div>

            <div className="portal__grid" role="group" aria-label="选择进入频道">
              {CHANNEL_ORDER.map((id) => {
                const meta = CHANNELS[id]
                const isCurrent = focused === id
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={isCurrent}
                    className={`portal__card ${isCurrent ? 'portal__card--active' : ''}`}
                    style={{ '--card-hue': `var(${meta.hueVar})` } as CSSProperties}
                    onMouseEnter={() => setFocused(id)}
                    onFocus={() => setFocused(id)}
                    onClick={() => onSelect(id)}
                  >
                    <span className="portal__num">{meta.index}</span>
                    <span className="portal__card-copy">
                      <span className="portal__card-title">{meta.label}</span>
                      <span className="portal__card-desc">{meta.portalDesc}</span>
                      <span className="portal__tag">{meta.gateTag}</span>
                    </span>
                    <span className="portal__card-arrow" aria-hidden="true">↗</span>
                  </button>
                )
              })}
            </div>

            <p className="portal__hint" aria-hidden="true">
              点击进入 · 也可按数字键 1–4 选择
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Portal
