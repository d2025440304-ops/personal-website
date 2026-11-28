import './About.css'

/**
 * 关于我板块
 * 左侧文字介绍 + 右侧关键信息卡片，内容均为占位，待用户补充
 */
function About() {
  return (
    <section className="section" id="about">
      <div className="container">
        <h2 className="section-title">关于我</h2>
        <div className="about-grid">
          {/* 左侧：自由叙述区 */}
          <div className="about-text">
            <p>
              这里放你的自我介绍。可以写写你的学习经历、
              为什么选择了后端方向、对什么技术领域感兴趣。
            </p>
            <p>
              好的自我介绍不是流水账，而是回答一个问题：
              <em>"为什么是你？"</em>——你做过什么、正在做什么、
              和别人不一样的地方在哪里。
            </p>
          </div>

          {/* 右侧：关键信息速览卡片 */}
          <dl className="about-facts">
            <div className="fact">
              <dt className="fact-key">方向</dt>
              <dd className="fact-value">后端开发</dd>
            </div>
            <div className="fact">
              <dt className="fact-key">语言</dt>
              <dd className="fact-value">C / C++</dd>
            </div>
            <div className="fact">
              <dt className="fact-key">竞赛</dt>
              <dd className="fact-value">蓝桥杯</dd>
            </div>
            <div className="fact">
              <dt className="fact-key">坐标</dt>
              <dd className="fact-value">待填写</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  )
}

export default About
