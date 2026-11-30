import './About.css'

/**
 * 关于板块
 * 只讲仓库能证明的事：从 C 手写数据结构，到 Swift 和 TypeScript 做能用的东西。
 * 不写个人叙事，不编经历。
 */
function About() {
  return (
    <section className="section" id="about">
      <div className="container">
        <h2 className="section-title" data-index="01">
          关于
        </h2>

        <div className="about">
          <div className="about__text">
            <p>
              我在写 C 的过程中起步：顺序表、链表、栈、队列、堆、二叉树，
              一个个手写实现，每个配一套测试驱动。
            </p>
            <p>
              后来做了两个能日常用的东西。一个是 macOS 原生的即时翻译，
              按热键就出来，不打断手上的事；另一个是给 Claude Code 命令行套的桌面界面，
              把终端里的事挪到合适的窗口里。
            </p>
            <p>
              最近在补计算机基础和 C++ 工程化，也在记录蓝桥杯的备考过程。
              这个网站本身也是其中之一。
            </p>
          </div>

          <dl className="about__facts">
            <div>
              <dt>最早</dt>
              <dd>C 语言数据结构</dd>
            </div>
            <div>
              <dt>现在</dt>
              <dd>Swift · TypeScript</dd>
            </div>
            <div>
              <dt>在学</dt>
              <dd>计算机基础 · C++ 工程化</dd>
            </div>
            <div>
              <dt>平台</dt>
              <dd>macOS</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  )
}

export default About
