/**
 * vitest 全局 setup：只做环境补齐，不放任何业务逻辑的桩。
 *
 * jsdom 没有实现下面这些浏览器 API，而源码在真实环境里假定它们存在：
 *   - matchMedia：Hero / Projects / Gate 都会调 window.matchMedia(...)
 *   - scrollTo / requestAnimationFrame：jsdom 要么报 Not implemented，要么不自带
 * Projects 里的 IntersectionObserver 有 typeof 守卫，不需要在这里补。
 */

import '@testing-library/jest-dom/vitest'
import { makeMediaQuery } from './match-media'

// 默认所有媒体查询都不命中：跟随鼠标、减弱动效、挖矿快进等增强行为全部关闭
if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => makeMediaQuery(false, query),
  })
}

// jsdom 未实现的滚动：stub 成空操作即可（App 的 replayGate 会调 scrollTo）
window.scrollTo = () => {}

// jsdom 默认不带 rAF；用宏任务近似一帧，足够驱动组件里的 rAF 循环走一拍
if (!window.requestAnimationFrame) {
  window.requestAnimationFrame = ((cb: FrameRequestCallback) =>
    setTimeout(() => cb(performance.now()), 0) as unknown as number) as typeof window.requestAnimationFrame
  window.cancelAnimationFrame = ((id: number) =>
    clearTimeout(id as unknown as ReturnType<typeof setTimeout>)) as typeof window.cancelAnimationFrame
}
