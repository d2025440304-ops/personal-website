import { useEffect, useRef } from 'react'

/**
 * 首屏摄影的极微视点跟随。
 * 只在精确指针、非减弱动效、元素可见且页面可见时运行；
 * 每帧直接写 transform，阻尼趋近后立即停帧。
 */
export function useHeroParallax<T extends HTMLElement>() {
  const rootRef = useRef<T>(null)
  const mediaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    const media = mediaRef.current
    if (!root || !media) return
    if (!window.matchMedia('(pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const cur = { x: 0, y: 0 }
    const target = { x: 0, y: 0 }
    let raf = 0
    let visible = true

    const write = () => {
      media.style.transform = `scale(1.02) translate3d(${cur.x.toFixed(2)}px, ${cur.y.toFixed(2)}px, 0)`
    }
    const tick = () => {
      raf = 0
      cur.x += (target.x - cur.x) * 0.06
      cur.y += (target.y - cur.y) * 0.06
      write()
      if (Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) > 0.001) {
        raf = requestAnimationFrame(tick)
      }
    }
    const wake = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(tick)
    }
    const onMove = (e: PointerEvent) => {
      const r = root.getBoundingClientRect()
      if (!r.width || !r.height) return
      // 反向位移，最大 ±6px
      target.x = (0.5 - (e.clientX - r.left) / r.width) * 6
      target.y = (0.5 - (e.clientY - r.top) / r.height) * 6
      wake()
    }
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf)
        raf = 0
      } else {
        wake()
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting)
      if (!visible) {
        cancelAnimationFrame(raf)
        raf = 0
      } else {
        wake()
      }
    })

    observer.observe(root)
    root.addEventListener('pointermove', onMove)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      observer.disconnect()
      root.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', onVisibility)
      cancelAnimationFrame(raf)
    }
  }, [])

  return { rootRef, mediaRef }
}
