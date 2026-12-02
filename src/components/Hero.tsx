import './Hero.css'

function Hero() {
  return (
    <section className="hero hero--editorial" id="top">
      <div className="container hero__inner">
        <div className="hero__copy">
          <p className="hero__kicker">DAI <span>个人主页 / 2026</span></p>

          <h1 className="hero__title">
            <span className="hero__line">从 C 到 Swift，</span>
            <span className="hero__line hero__line--accent">做些真的会用的工具。</span>
          </h1>

          <div className="hero__foot">
            <p className="hero__lede">
              我是 Dai，后端方向的学生。这里记录 macOS 项目、数据结构练习，也留几页生活和笔记。
            </p>

            <div className="hero__actions">
              <a className="btn btn--solid" href="#projects">
                看项目
              </a>
              <a className="btn btn--ghost" href="#about">
                认识 Dai
              </a>
            </div>
          </div>

          <p className="hero__index" aria-hidden="true">
            <span>01</span> / 04 <i /> C · Swift · TypeScript
          </p>
        </div>

        <div className="hero__collage" role="group" aria-label="个人主页图片拼贴">
          <figure className="hero__photo hero__photo--roof">
            <img
              src="/images/rooftop.webp"
              alt="一位人物坐在城市建筑外沿，远处是蓝天与云"
              width="1192"
              height="1164"
              fetchPriority="high"
            />
          </figure>

          <figure className="hero__photo hero__photo--birds" aria-hidden="true">
            <img src="/images/doves.webp" alt="" width="506" height="508" />
          </figure>

          <figure className="hero__photo hero__photo--stage" aria-hidden="true">
            <img src="/images/stage.webp" alt="" width="330" height="332" />
          </figure>

          <div className="hero__avatar">
            <img src="/images/avatar.webp" alt="个人主页头像" width="334" height="328" />
          </div>

          <span className="hero__collage-mark" aria-hidden="true">D.</span>
        </div>
      </div>
    </section>
  )
}

export default Hero
