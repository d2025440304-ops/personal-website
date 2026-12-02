import rooftopSky from '../assets/rooftop-sky.webp'
import TiledImage from './TiledImage'
import './Hero.css'

/**
 * 技术频道首屏
 * 全幅楼顶图像以五条竖向切片展开，底部用一行事实和两个直角入口收束；
 * 不再有鼠标手电筒网格，视觉重心交给真实建筑照片与宋体大字。
 */

// 两行都控制在 8 个汉字以内，390px 宽屏也不会被尴尬折断
const TITLE_LINES = ['楼顶的天空很宽，', '楼下的代码很长。']

function Hero() {
  return (
    <section className="hero hero--tech hero--photo" id="top">
      <TiledImage
        src={rooftopSky}
        position="var(--hero-image-pos, 64% 28%)"
        className="hero__visual hero__visual--rooftop"
      />
      <div className="hero__scrim" aria-hidden="true" />

      <div className="container hero__inner">
        <div className="hero__copy">
          <p className="hero__eyebrow">03 · TECH / BACKEND NOTES</p>
          <h1 className="hero__title">
            {TITLE_LINES.map((line, i) => (
              <span className="hero__line" key={line}>
                <span className="text-sheen" style={{ animationDelay: `${120 + i * 90}ms` }}>
                  {line}
                </span>
              </span>
            ))}
          </h1>
        </div>

        <div className="hero__foot">
          <p className="hero__lede">
            我是 Dai，大一，后端方向。用 C 手写数据结构，用 Swift 和 TypeScript 写每天在用的小工具。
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
      </div>
    </section>
  )
}

export default Hero
