/**
 * 测试专用的 MediaQueryList 假对象：jsdom 没有 window.matchMedia，
 * Hero / Projects / Gate 都会调它决定增强行为是否开启。
 */

export type FakeMediaQueryList = {
  matches: boolean
  media: string
  onchange: null
  addListener: () => void
  removeListener: () => void
  addEventListener: () => void
  removeEventListener: () => void
  dispatchEvent: () => boolean
}

export const makeMediaQuery = (matches: boolean, media = ''): FakeMediaQueryList => ({
  matches,
  media,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})
