import { useHeroParallax } from './useHeroParallax'
import './Hero.css'

const TITLE_LINES = ['我写每天能用的', 'macOS 小工具，', '也用 C 手写数据结构。']

/** 技术频道首屏：rooftop 满屏出血摄影 + 四条竖向切口一次揭示 */
function Hero() {
  const { rootRef, mediaRef } = useHeroParallax<HTMLElement>()

  return (
    <section className="hero hero--tech" id="top" ref={rootRef}>
      <div className="hero__media film-grain" aria-hidden="true">
        <div className="hero__parallax" ref={mediaRef}>
          <img
            className="hero__img hero__img--rooftop"
            src="/covers/rooftop.webp"
            alt=""
            width="1192"
            height="1164"
            decoding="async"
            fetchPriority="high"
          />
        </div>
        <div className="hero__scrim" />
        <div className="hero__strips">
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i} className="hero__strip" style={{ '--i': i } as React.CSSProperties} />
          ))}
        </div>
      </div>

      <div className="hero__sign street-sign" aria-hidden="true">
        <span>前胜路 / 乐山街</span>
        <span>DBEXY.ME · TECH 03</span>
      </div>

      <div className="container hero__inner">
        <h1 className="hero__title">
          {TITLE_LINES.map((line, i) => (
            <span className="hero__line" key={line}>
              <span style={{ animationDelay: `${160 + i * 85}ms` }}>{line}</span>
            </span>
          ))}
        </h1>

        <div className="hero__foot">
          <p className="hero__lede">我是 Dai，后端方向的学生。十一个公开仓库，用 C、Swift 和 TypeScript 写成。</p>
          <div className="hero__actions">
            <a className="btn btn--solid" href="#projects">看项目</a>
            <a className="btn btn--ghost" href="#contact">联系我</a>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
