import './Hero.css'

/**
 * 首屏板块
 * 视觉主体是一个仿真终端窗口，用 whoami 命令的输出做自我介绍
 * —— 极客风的直白表达，同时天然适合放占位内容
 */
function Hero() {
  return (
    <header className="hero" id="top">
      <div className="container hero-inner">
        {/* 仿真终端窗口 */}
        <div className="terminal">
          {/* 窗口标题栏：三个 macOS 风格圆点 */}
          <div className="terminal-titlebar">
            <span className="terminal-dot dot-red" />
            <span className="terminal-dot dot-yellow" />
            <span className="terminal-dot dot-green" />
            <span className="terminal-title">dai@localhost ~</span>
          </div>

          {/* 终端内容区：占位文案，之后替换成真实信息 */}
          <div className="terminal-body">
            <p className="terminal-line">
              <span className="prompt">$</span> whoami
            </p>
            <p className="terminal-output">
              你好，我是 <span className="highlight">Dai</span>
            </p>
            <p className="terminal-output">
              一名后端开发学习者 / C++ 竞赛选手
            </p>

            <p className="terminal-line">
              <span className="prompt">$</span> cat status.txt
            </p>
            <p className="terminal-output">
              <span className="status-key">当前状态</span>：网站搭建中，内容逐步填充…
            </p>
            <p className="terminal-output">
              <span className="status-key">正在学习</span>：后端开发 / 计算机基础
            </p>

            <p className="terminal-line">
              <span className="prompt">$</span>
              <span className="hero-cursor">▊</span>
            </p>
          </div>
        </div>

        {/* 向下滚动提示 */}
        <a href="#about" className="scroll-hint" aria-label="向下滚动">
          <span className="scroll-hint-text">scroll</span>
          <span className="scroll-hint-arrow">↓</span>
        </a>
      </div>
    </header>
  )
}

export default Hero
