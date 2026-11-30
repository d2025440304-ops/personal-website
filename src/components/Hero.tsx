import './Hero.css'

/**
 * 首屏
 * 一句宋体大字说清我做什么，下面一行补充说明和两个入口。
 * 全站唯一的入场动效在这里：标题逐行从下方升起，只播一次。
 */

// 标题按行拆开，每行单独做遮罩升起
const TITLE_LINES = ['我写每天能用的', 'macOS 小工具，', '也从 C 手写数据结构。']

function Hero() {
  return (
    <section className="hero" id="top">
      <div className="container hero__inner">
        <h1 className="hero__title">
          {TITLE_LINES.map((line, i) => (
            <span className="hero__line" key={line}>
              <span style={{ animationDelay: `${120 + i * 90}ms` }}>{line}</span>
            </span>
          ))}
        </h1>

        <div className="hero__foot">
          <p className="hero__lede">
            我是 Dai，后端方向的学生。十一个公开仓库，用 C、Swift 和 TypeScript 写成。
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
