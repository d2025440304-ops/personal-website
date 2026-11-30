import './About.css'

/**
 * 关于板块
 * 只讲仓库能证明的事：从 C 手写数据结构，到 Swift 和 TypeScript 做能用的东西。
 * 原来的"技能"板块并到这里：用过什么、在学什么，各一行，不打星级。
 */

const facts = [
  { term: '写过的语言', desc: 'C、C++、Swift、TypeScript' },
  { term: '常用工具', desc: 'Git、Linux、GDB、CMake、Electron、React、SQLite' },
  { term: '正在学', desc: '数据结构与算法、操作系统、计算机网络、C++ 工程化' },
]

function About() {
  return (
    <section className="chapter" id="about">
      <div className="container chapter__grid">
        <h2 className="chapter__title text-sheen">关于</h2>

        <div>
          <div className="about__text">
            <p>
              我从 C 起步：顺序表、链表、栈、队列、堆、二叉树，一个个手写实现，每个配一套测试驱动。
            </p>
            <p>
              后来做了两个自己每天在用的东西。一个是 macOS 原生的即时翻译，按热键就出来，不打断手上的事；另一个是给
              Claude Code 命令行套的桌面界面，把终端里的事挪到更合适的窗口里。
            </p>
            <p>最近在补计算机基础和 C++ 工程化，也在记录蓝桥杯的备考过程。这个网站本身也是练手的一部分。</p>
          </div>

          <dl className="about__facts">
            {facts.map((f) => (
              <div key={f.term}>
                <dt>{f.term}</dt>
                <dd>{f.desc}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

export default About
