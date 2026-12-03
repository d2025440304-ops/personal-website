import type { CSSProperties } from 'react'
import rooftopSky from '../assets/rooftop-sky.webp'
import avatar from '../assets/avatar.webp'
import './Hero.css'

/**
 * 技术频道首屏
 * 楼顶照片先以错位竖切片出现，再对齐铺满视口；
 * 移动端正向拆成「上图下文」，避免把桌面构图简单缩小。
 */
const TITLE_LINES = ['楼顶的天空很宽，', '楼下的代码很长。']
const SLICES = [0, 1, 2, 3, 4]

function Hero() {
  return (
    <section className="hero hero--tech" id="top">
      <div className="hero__media" aria-hidden="true">
        {SLICES.map((i) => (
          <span
            className="hero__slice"
            key={i}
            style={{ '--i': i, animationDelay: `${i * 45}ms` } as CSSProperties}
          >
            <img
              src={rooftopSky}
              alt=""
              width="1192"
              height="1164"
              fetchPriority={i === 0 ? 'high' : 'auto'}
              loading={i === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
          </span>
        ))}
      </div>
      <div className="hero__scrim" aria-hidden="true" />

      <div className="container hero__inner">
        <div className="hero__copy">
          <p className="hero__kicker">Dai · 大一 · 后端方向</p>
          <h1 className="hero__title">
            {TITLE_LINES.map((line, i) => (
              <span className="hero__line" key={line}>
                <span style={{ animationDelay: `${150 + i * 70}ms` }}>{line}</span>
              </span>
            ))}
          </h1>
          <p className="hero__lede">
            我是 Dai，大一，后端方向。用 C 手写数据结构，用 Swift 写每天在用的小工具。
          </p>
          <div className="hero__actions">
            <a className="btn btn--solid" href="#projects">
              看项目
            </a>
            <a className="btn btn--ghost" href="#contact">
              联系我
            </a>
          </div>
        </div>

        <figure className="hero__portrait">
          <img src={avatar} alt="Dai 的个人头像" width="260" height="260" />
          <figcaption>C / C++ · macOS</figcaption>
        </figure>
      </div>

      <a className="hero__next" href="#doves" aria-label="继续向下滚动">
        向下
      </a>
    </section>
  )
}

export default Hero
