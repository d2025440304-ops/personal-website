import { useEffect, useRef } from 'react'
import './Hero.css'

/**
 * 首屏
 * 一句宋体大字说清我做什么，下面一行补充说明和两个入口。
 * 背后是一片跟随鼠标的光：光圈照到哪里，哪里的网格就显出来。
 * 标题逐行从下方升起，只播一次（入场终端在场时暂停，幕布上卷才开始）。
 */

// 标题按行拆开，每行单独做遮罩升起
const TITLE_LINES = ['我写每天能用的', 'macOS 小工具，', '也用 C 手写数据结构。']

// 光圈追鼠标的缓动系数：每帧走剩余距离的这个比例，越小越"拖"
const FOLLOW = 0.08

function Hero() {
  const heroRef = useRef<HTMLElement>(null)

  // 鼠标跟随：只在有精确指针（鼠标/触控板）的设备上启用
  useEffect(() => {
    const hero = heroRef.current
    if (!hero || !window.matchMedia('(pointer: fine)').matches) return
    // 减弱动效时连这层跟着指针缓动的光也不要动
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // 初始位置与 CSS 里的默认值一致（右上方）
    const cur = { x: 0.68, y: 0.32 }
    const target = { ...cur }
    let raf = 0

    /** 每帧把当前位置往目标挪一点，足够接近就停下，不空转 */
    const tick = () => {
      cur.x += (target.x - cur.x) * FOLLOW
      cur.y += (target.y - cur.y) * FOLLOW
      hero.style.setProperty('--mx', `${cur.x * 100}%`)
      hero.style.setProperty('--my', `${cur.y * 100}%`)
      raf =
        Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) > 0.001
          ? requestAnimationFrame(tick)
          : 0
    }

    const onMove = (e: PointerEvent) => {
      const r = hero.getBoundingClientRect()
      target.x = (e.clientX - r.left) / r.width
      target.y = (e.clientY - r.top) / r.height
      if (!raf) raf = requestAnimationFrame(tick)
    }

    hero.addEventListener('pointermove', onMove)
    return () => {
      hero.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <section className="hero" id="top" ref={heroRef}>
      <div className="hero__light" aria-hidden="true" />
      <div className="hero__grid" aria-hidden="true" />

      <div className="container hero__inner">
        <h1 className="hero__title">
          {TITLE_LINES.map((line, i) => (
            <span className="hero__line" key={line}>
              <span className="text-sheen" style={{ animationDelay: `${120 + i * 90}ms` }}>
                {line}
              </span>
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
