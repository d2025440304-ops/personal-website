import { useEffect, useState, type CSSProperties } from 'react'
import avatarImg from '../assets/avatar.webp'
import rooftopSky from '../assets/rooftop-sky.webp'
import voidDoves from '../assets/void-doves.webp'
import { CHANNELS, CHANNEL_ORDER, type ChannelId } from '../data/channels'
import TiledImage from './TiledImage'
import './Portal.css'

type Props = {
  /** 默认高亮/直接进入的目标频道 */
  initialChannel: ChannelId
  /** 选择某个方向，播放该方向的专属开场动画 */
  onSelect: (channel: ChannelId) => void
  /** 直接跳过门扉与动画，进入当前焦点频道 */
  onSkip: (channel: ChannelId) => void
}

type PortalVisualSpec = {
  src: string
  position: string
  size: 'cover' | 'contain'
}

const VISUALS: Record<ChannelId, PortalVisualSpec> = {
  life: {
    src: rooftopSky,
    position: 'var(--portal-life-pos, 45% 32%)',
    size: 'cover',
  },
  study: {
    src: rooftopSky,
    position: 'var(--portal-study-pos, 82% 58%)',
    size: 'cover',
  },
  tech: {
    src: voidDoves,
    position: 'center center',
    size: 'contain',
  },
  thoughts: {
    src: voidDoves,
    position: 'center center',
    size: 'contain',
  },
}

/**
 * 四选一全幅入口门扉
 * 桌面是四列纵向建筑手风琴，窄屏转为四行全宽手风琴；
 * 点击任意门扉立即进入对应频道，数字键 1–4 保持快捷选择。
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
      <header className="portal__top">
        <div className="portal__brand">
          <img className="portal__avatar" src={avatarImg} alt="" width="28" height="28" />
          <span>DAI · DBEXY.ME</span>
        </div>
        <button type="button" className="portal__skip" onClick={() => onSkip(focused)}>
          直接进入{CHANNELS[focused].label}
        </button>
      </header>

      <div className="portal__stage" role="list">
        {CHANNEL_ORDER.map((id) => {
          const meta = CHANNELS[id]
          const visual = VISUALS[id]
          const isCurrent = focused === id
          return (
            <button
              key={id}
              type="button"
              role="listitem"
              className={`portal__card portal__card--${id} ${isCurrent ? 'portal__card--active' : ''}`}
              style={{ '--card-hue': `var(${meta.hueVar})` } as CSSProperties}
              onMouseEnter={() => setFocused(id)}
              onFocus={() => setFocused(id)}
              onClick={() => onSelect(id)}
            >
              <TiledImage
                src={visual.src}
                position={visual.position}
                size={visual.size}
                className={`portal__visual portal__visual--${id}`}
              />
              <div className="portal__scrim" aria-hidden="true" />

              <div className="portal__card-index" aria-hidden="true">
                <span>{meta.index}</span>
                <span>{meta.en}</span>
              </div>

              <div className="portal__card-copy">
                <h2 className="portal__card-title">{meta.label}</h2>
                <p className="portal__card-desc">{meta.portalDesc}</p>

                <div className="portal__card-foot">
                  <span className="portal__tag">{meta.gateTag}</span>
                  <span className="portal__arrow" aria-hidden="true">
                    进入 →
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      <p className="portal__hint" aria-hidden="true">
        点击任意门扉观看开场，或按数字键 1–4 快速进入
      </p>
    </section>
  )
}

export default Portal
