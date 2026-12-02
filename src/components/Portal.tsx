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

type TileLayout = {
  name: 'desktop' | 'tablet' | 'mobile'
  cols: number
  rows: number
  base: number
  step: number
  jitter: (r: number, c: number) => number
}

// 三套瓷砖矩阵严格对应三端：6×4 / 4×4 / 3×5，错峰公式来自设计规格
const TILE_LAYOUTS: TileLayout[] = [
  {
    name: 'desktop',
    cols: 6,
    rows: 4,
    base: 60,
    step: 48,
    jitter: (r, c) => ((r * 3 + c) % 2) * 18,
  },
  {
    name: 'tablet',
    cols: 4,
    rows: 4,
    base: 60,
    step: 52,
    jitter: (r, c) => ((r + c) % 2) * 16,
  },
  {
    name: 'mobile',
    cols: 3,
    rows: 5,
    base: 50,
    step: 48,
    jitter: (r, c) => ((r + c) % 2) * 14,
  },
]

/** 白瓷砖遮片层：只负责入场揭示，播完即整层移除 */
function TileLayer({ layout }: { layout: TileLayout }) {
  const tiles = []
  for (let r = 0; r < layout.rows; r++) {
    for (let c = 0; c < layout.cols; c++) {
      const delay = layout.base + (r + c) * layout.step + layout.jitter(r, c)
      tiles.push(
        <span
          key={`${r}-${c}`}
          className="portal__tile"
          style={{ '--r': r, '--c': c, '--d': `${delay}ms` } as CSSProperties}
        />,
      )
    }
  }
  return (
    <div
      className={`portal__tiles portal__tiles--${layout.name}`}
      style={{ '--cols': layout.cols, '--rows': layout.rows } as CSSProperties}
      aria-hidden="true"
    >
      {tiles}
    </div>
  )
}

/** 四频道对应的满屏摄影底图；stage / doves 都按精确裁切规则处理 */
function PortalCover({ channel }: { channel: ChannelId }) {
  if (channel === 'thoughts') {
    return (
      <div className="portal-cover portal-cover--thoughts">
        <img
          className="portal-cover__doves"
          src="/covers/doves.webp"
          alt=""
          width="506"
          height="508"
          decoding="async"
          fetchPriority="high"
        />
      </div>
    )
  }

  if (channel === 'life') {
    return (
      <div className="portal-cover portal-cover--life">
        <img
          className="portal-cover__img portal-cover__img--life"
          src="/covers/rooftop.webp"
          alt=""
          width="1192"
          height="1164"
          decoding="async"
          fetchPriority="high"
        />
        <div className="portal-cover__stage" aria-hidden="true">
          <img src="/covers/stage.webp" alt="" width="330" height="332" decoding="async" />
        </div>
      </div>
    )
  }

  if (channel === 'study') {
    return (
      <div className="portal-cover portal-cover--study">
        <img
          className="portal-cover__img portal-cover__img--study"
          src="/covers/rooftop.webp"
          alt=""
          width="1192"
          height="1164"
          decoding="async"
          fetchPriority="high"
        />
        <div className="portal-cover__coordinates" aria-hidden="true" />
      </div>
    )
  }

  return (
    <div className="portal-cover portal-cover--tech">
      <img
        className="portal-cover__img portal-cover__img--tech"
        src="/covers/rooftop.webp"
        alt=""
        width="1192"
        height="1164"
        decoding="async"
        fetchPriority="high"
      />
    </div>
  )
}

/**
 * 四选一入口门扉
 * 满屏胶片封面 + 白瓷砖平铺展开 + 底部四栏编辑部目录。
 * DOM/ARIA 契约保留：role=list/listitem、数字键 1–4、initialChannel 焦点与同步 onSelect。
 */
function Portal({ initialChannel, onSelect, onSkip }: Props) {
  const [focused, setFocused] = useState<ChannelId>(initialChannel)
  const [tilesGone, setTilesGone] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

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

  // 瓷砖动画最长约 1s；播完移除整层，避免常驻 GPU 合成层
  useEffect(() => {
    if (tilesGone) return
    const timer = window.setTimeout(() => setTilesGone(true), 1100)
    return () => window.clearTimeout(timer)
  }, [tilesGone])

  const activeHue = `var(${CHANNELS[focused].hueVar})`

  return (
    <section
      className="portal"
      aria-label="选一个频道进去"
      style={{ '--portal-hue': activeHue } as CSSProperties}
    >
      <div className="portal__backdrop film-grain" aria-hidden="true">
        {CHANNEL_ORDER.map((id) => (
          <div
            key={id}
            className={`portal__cover ${id === focused ? 'portal__cover--active' : ''}`}
          >
            <PortalCover channel={id} />
          </div>
        ))}
        <div className="portal__scrim" />
      </div>

      {!tilesGone && TILE_LAYOUTS.map((layout) => <TileLayer key={layout.name} layout={layout} />)}

      <div className="container portal__inner">
        <header className="portal__top">
          <p className="portal__brand">
            <span>DBEXY.ME</span>
            <span className="portal__brand-index">/ 00</span>
          </p>
          <button type="button" className="portal__skip" onClick={() => onSkip(focused)}>
            直接进入{CHANNELS[focused].label}
          </button>
        </header>

        <div className="portal__head">
          <h1 className="portal__title">
            <span>四个角落，都是我。</span>
          </h1>
          <p className="portal__sub">选一个进去逛逛；进去之后还能随时换。</p>
        </div>

        <ul className="portal__grid">
          {CHANNEL_ORDER.map((id, idx) => {
            const meta = CHANNELS[id]
            const isCurrent = focused === id
            return (
              <li className="portal__item" key={id}>
                <button
                  type="button"
                  className={`portal__card ${isCurrent ? 'portal__card--active' : ''}`}
                  style={{ '--i': idx } as CSSProperties}
                  onMouseEnter={() => setFocused(id)}
                  onFocus={() => setFocused(id)}
                  onClick={() => onSelect(id)}
                >
                  <span className="portal__num">
                    {meta.index} <span className="idx-slash">·</span> {meta.en}
                  </span>
                  <span className="portal__card-main">
                    <span className="portal__card-title">{meta.label}</span>
                    <span className="portal__card-desc">{meta.portalDesc}</span>
                  </span>
                  <span className="portal__card-foot">
                    <span className="portal__tag">{meta.gateTag}</span>
                    <span className="portal__arrow" aria-hidden="true">
                      进入 →
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>

        <p className="portal__hint" aria-hidden="true">
          点一扇门，或按 1–4 直接进
        </p>
      </div>
    </section>
  )
}

export default Portal
