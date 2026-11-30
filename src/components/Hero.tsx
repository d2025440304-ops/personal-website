import './Hero.css'

/**
 * 首屏
 * 进门后的第一屏：一句说清我是谁 + 一个硬事实。
 * 不用终端造型——那是登录门的事，这里靠版面和字号说话。
 */
function Hero() {
  return (
    <header className="hero" id="top">
      <div className="container hero__inner">
        <p className="hero__eyebrow">Dai · 开发者</p>

        <h1 className="hero__title">
          写 C、Swift 和 TypeScript <br />
          的人
        </h1>

        <p className="hero__lede">
          十一个公开仓库，从手写数据结构，到 macOS 原生应用，
          再到给命令行工具套的图形界面。
        </p>

        <div className="hero__actions">
          <a className="btn btn--primary" href="#projects">
            看项目
          </a>
          <a className="btn btn--ghost" href="#contact">
            联系我
          </a>
        </div>

        <dl className="hero__facts">
          <div>
            <dt>公开仓库</dt>
            <dd>11</dd>
          </div>
          <div>
            <dt>语言</dt>
            <dd>C · Swift · TS</dd>
          </div>
          <div>
            <dt>单元测试</dt>
            <dd>71</dd>
          </div>
        </dl>
      </div>
    </header>
  )
}

export default Hero
