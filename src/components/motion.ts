import type { CSSProperties } from 'react'

export type SpringState = {
  value: number
  velocity: number
}

/** 推进一次阻尼弹簧状态，供 Canvas / rAF 动效共享 */
export function stepSpring(
  state: SpringState,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
): SpringState {
  const step = Math.min(Math.max(dt, 0), 0.05)
  const acceleration = (target - state.value) * stiffness - state.velocity * damping
  state.velocity += acceleration * step
  state.value += state.velocity * step

  if (Math.abs(target - state.value) < 0.001 && Math.abs(state.velocity) < 0.001) {
    state.value = target
    state.velocity = 0
  }

  return state
}

/** 把数值限制在闭区间内 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** 线性插值 */
export function lerp(from: number, to: number, progress: number): number {
  return from + (to - from) * progress
}

/**  expo 缓出曲线 */
export function easeOutExpo(progress: number): number {
  const t = clamp(progress, 0, 1)
  return t === 1 ? 1 : 1 - 2 ** (-10 * t)
}

/** 四次方缓入缓出曲线 */
export function easeInOutQuart(progress: number): number {
  const t = clamp(progress, 0, 1)
  return t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2
}

/** 安全读取系统减弱动效偏好，测试与异常环境一律按不减弱处理 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false

  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches === true
  } catch {
    return false
  }
}

export const TILE_STRIP_COUNT = 5

/**
 * 生成第 index 条竖向拼图的背景与裁切样式。
 * 所有切片都绘制同一张完整背景，只用 clip-path 露出自己的竖条；
 * 同时输出 --tile-* 自定义属性，供 CSS 做逐条 shutter 展开。
 */
export function getTileSliceStyle(
  index: number,
  total: number,
  imageUrl: string,
  position = 'center center',
  size = 'cover',
): CSSProperties {
  const stripCount = Math.max(1, Math.floor(total))
  const stripIndex = clamp(Math.floor(index), 0, stripCount - 1)
  const left = (stripIndex / stripCount) * 100
  const right = ((stripCount - stripIndex - 1) / stripCount) * 100

  return {
    backgroundImage: `url("${imageUrl}")`,
    backgroundPosition: position,
    backgroundRepeat: 'no-repeat',
    backgroundSize: size,
    clipPath: `inset(0 ${right}% 0 ${left}%)`,
    '--tile-index': String(stripIndex),
    '--tile-left': `${left}%`,
    '--tile-right': `${right}%`,
  } as CSSProperties
}
