import { afterEach, describe, expect, it } from 'vitest'
import {
  clamp,
  easeInOutQuart,
  easeOutExpo,
  getTileSliceStyle,
  lerp,
  prefersReducedMotion,
  stepSpring,
} from './components/motion'
import { makeMediaQuery } from './test/match-media'

const originalMatchMedia = window.matchMedia

afterEach(() => {
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: originalMatchMedia })
})

describe('motion helpers', () => {
  it('damped spring converges to its target and settles velocity', () => {
    const state = { value: 0, velocity: 0 }
    for (let i = 0; i < 600; i++) stepSpring(state, 12, 125, 22, 1 / 60)
    expect(state.value).toBe(12)
    expect(state.velocity).toBe(0)
  })

  it('clamps large frame deltas to 50ms', () => {
    const longFrame = { value: 0, velocity: 0 }
    const clampedFrame = { value: 0, velocity: 0 }
    stepSpring(longFrame, 10, 125, 22, 0.5)
    stepSpring(clampedFrame, 10, 125, 22, 0.05)
    expect(longFrame).toEqual(clampedFrame)
  })

  it('provides bounded scalar helpers and endpoint-safe easing', () => {
    expect(clamp(-2, 0, 1)).toBe(0)
    expect(clamp(0.4, 0, 1)).toBe(0.4)
    expect(clamp(2, 0, 1)).toBe(1)
    expect(lerp(10, 20, 0.25)).toBe(12.5)
    expect(easeOutExpo(0)).toBe(0)
    expect(easeOutExpo(1)).toBe(1)
    expect(easeOutExpo(2)).toBe(1)
    expect(easeInOutQuart(0)).toBe(0)
    expect(easeInOutQuart(0.5)).toBe(0.5)
    expect(easeInOutQuart(1)).toBe(1)
    expect(easeInOutQuart(-1)).toBe(0)
  })

  it('reads the reduced motion preference and handles missing matchMedia', () => {
    window.matchMedia = (query: string) => makeMediaQuery(true, query)
    expect(prefersReducedMotion()).toBe(true)
    window.matchMedia = (query: string) => makeMediaQuery(false, query)
    expect(prefersReducedMotion()).toBe(false)
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: undefined })
    expect(prefersReducedMotion()).toBe(false)
  })
})

describe('getTileSliceStyle', () => {
  it('covers the full width with five contiguous, non-overlapping strips', () => {
    const slices = Array.from({ length: 5 }, (_, index) =>
      getTileSliceStyle(index, 5, '/image.webp'),
    )
    const bounds = slices.map((style) => {
      const match = String(style.clipPath).match(/^inset\(0 ([\d.]+)% 0 ([\d.]+)%\)$/)
      expect(match).not.toBeNull()
      const right = Number(match?.[1])
      const left = Number(match?.[2])
      return [left, 100 - right]
    })
    expect(bounds).toEqual([[0, 20], [20, 40], [40, 60], [60, 80], [80, 100]])
    expect(bounds[0][0]).toBe(0)
    expect(bounds.at(-1)?.[1]).toBe(100)
    for (let i = 1; i < bounds.length; i++) expect(bounds[i - 1][1]).toBe(bounds[i][0])
  })

  it('normalizes empty totals and clamps indices into the available strip range', () => {
    expect(getTileSliceStyle(10, 0, '/image.webp').clipPath).toBe('inset(0 0% 0 0%)')
    expect(getTileSliceStyle(-4, 3, '/image.webp').clipPath).toBe('inset(0 66.66666666666666% 0 0%)')
    expect(getTileSliceStyle(9, 3, '/image.webp').clipPath).toBe('inset(0 0% 0 66.66666666666666%)')
  })
})
