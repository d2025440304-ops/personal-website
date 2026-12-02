import './Hero.css'

/**
 * 技术频道首屏
 * 满屏影像编辑构图：右侧是楼顶蓝调封面，底部是白鸽封面的平铺轨道。
 * 图片只负责建立视觉气质，正文仍然只讲 Dai 自己的仓库与学习方向。
 */

// 标题按行拆开，每行单独做遮罩升起
const TITLE_LINES = ['写每天会用的工具，', '练能走到后端深处的基本功。']

function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero__media" aria-hidden="true">
        <img
          className="hero__photo"
          src="/images/asen-rooftop.webp"
          alt=""
          width="1192"
          height="1164"
          decoding="async"
          fetchPriority="high"
        />
      </div>
      <div className="hero__light" aria-hidden="true" />
      <div className="hero__grid" aria-hidden="true" />

      <div className="container hero__inner">
        <div className="hero__copy">
          <p className="hero__kicker">个人主页 · 后端方向</p>
          <h1 className="hero__title">
            {TITLE_LINES.map((line, i) => (
              <span className="hero__line" key={line}>
                <span className="text-sheen" style={{ animationDelay: `${140 + i * 110}ms` }}>
                  {line}
                </span>
              </span>
            ))}
          </h1>

          <div className="hero__foot">
            <p className="hero__lede">
              我是 Dai，后端方向的大一学生。这里收集我正在做的 macOS 小工具、桌面客户端、手写数据结构，以及写代码之外让生活慢下来的记录。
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
      </div>

      <div className="hero__doves art-strip" aria-hidden="true" />
    </section>
  )
}

export default Hero
