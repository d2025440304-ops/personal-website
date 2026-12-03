import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import Gate from './components/Gate'
import { buildHistory, meetsTarget, minerHeader, visitorInput, type GuestReceipt } from './components/chain'
import { sha256, toHex } from './components/sha256'
import { makeMediaQuery } from './test/match-media'

/**
 * G4：挖矿的两条收尾路径。
 *   1. 页面被切到后台 → 立刻停手（不再烧 CPU 和电量），回到前台直接用快进难度补出结果
 *   2. 总时长超过上限 → 同样收尾，不让访客卡在开场画面
 *
 * 时间线全部受测试控制：假 setTimeout 驱动步进机，rAF 换成手动队列
 * （fireFrame 一拍一格），performance.now 每调用 +5ms 让校准循环按假时间结束。
 * 两条路径都在出块之前介入，所以结果确定、不依赖运气。
 */

beforeEach(() => {
  window.matchMedia = (query: string) => makeMediaQuery(false, query)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  window.matchMedia = (query: string) => makeMediaQuery(false, query)
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
  cleanup()
})

const RACE_NONCE = () =>
  [...document.querySelectorAll('.race__nonce')].map((el) => Number(el.textContent?.replace(/,/g, '')))

/** 假时钟 + 手动 rAF + 可控的 document.hidden */
function installHarness() {
  let hidden = false
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  let fakeNow = 0
  vi.spyOn(performance, 'now').mockImplementation(() => (fakeNow += 5))

  const queue = new Map<number, FrameRequestCallback>()
  let seq = 0
  const origRaf = window.requestAnimationFrame
  const origCancel = window.cancelAnimationFrame
  window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    queue.set(++seq, cb)
    return seq
  }) as typeof window.requestAnimationFrame
  window.cancelAnimationFrame = ((id: number) => {
    queue.delete(id)
  }) as typeof window.cancelAnimationFrame

  return {
    setHidden(next: boolean) {
      hidden = next
      document.dispatchEvent(new Event('visibilitychange'))
    },
    fireFrame() {
      const frames = [...queue.values()]
      queue.clear()
      for (const cb of frames) cb(performance.now())
    },
    pendingFrames: () => queue.size,
    restore() {
      window.requestAnimationFrame = origRaf
      window.cancelAnimationFrame = origCancel
    },
  }
}

/** 推到 STEP_MINE：四个候选区块出现在世界里，挖矿效果已挂载但一帧都还没跑 */
function advanceToMining() {
  let guard = 0
  while (document.querySelectorAll('.block--live').length < 4 && guard++ < 200) {
    act(() => {
      vi.advanceTimersByTime(100)
    })
  }
  expect(document.querySelectorAll('.block--live')).toHaveLength(4)
}

/** 用链的规则独立重算凭证，不信任组件 */
function expectValidReceipt(receipt: GuestReceipt) {
  const tip = buildHistory()[3].hash
  const head = minerHeader(visitorInput(), tip, receipt.miner)
  const words = sha256(`${head}${receipt.nonce}`)
  expect(toHex(words)).toBe(receipt.hash)
  expect(meetsTarget(words, receipt.bits)).toBe(true)
}

describe('Gate：挖矿的收尾路径', () => {
  it('切到后台立即停手（rAF 被收回、读数不再推进），回到前台直接补出结果', () => {
    const onLift = vi.fn()
    const h = installHarness()

    try {
      render(<Gate onLift={onLift} onDone={vi.fn()} />)
      advanceToMining()
      // 排队中的两拍：页面运镜一拍 + 挖矿时间片一拍
      const framesBefore = h.pendingFrames()
      expect(framesBefore).toBeGreaterThan(0)

      // 1) 隐藏：挖矿时间片被收回，读数停在零点
      act(() => {
        h.setHidden(true)
      })
      expect(h.pendingFrames()).toBeLessThan(framesBefore)
      expect(RACE_NONCE()).toEqual([0, 0, 0, 0])

      // 后台里再拍几帧也不会推进：没有被重新排上的时间片
      act(() => {
        h.fireFrame()
      })
      expect(RACE_NONCE()).toEqual([0, 0, 0, 0])
      expect(document.querySelector('.block--won')).toBeNull()

      // 2) 回到前台：不再慢慢挖，直接用快进难度出块
      act(() => {
        h.setHidden(false)
      })
      expect(document.querySelector('.block--won')).not.toBeNull()

      // 凭证与快进路径同难度（12 bits），PoW 可独立验证
      fireEvent.click(screen.getByRole('button', { name: '进入主页' }))
      const receipt = onLift.mock.calls[0][0] as GuestReceipt
      expect(receipt.bits).toBe(12)
      expectValidReceipt(receipt)
    } finally {
      h.restore()
    }
  })

  it('挖矿超过总时长上限就收尾，不让访客一直等', () => {
    const onLift = vi.fn()
    const h = installHarness()

    try {
      render(<Gate onLift={onLift} onDone={vi.fn()} />)
      advanceToMining()

      // 一帧都不跑，纯靠超时兜底
      act(() => {
        vi.advanceTimersByTime(11_900)
      })
      expect(document.querySelector('.block--won')).toBeNull()

      act(() => {
        vi.advanceTimersByTime(200)
      })
      expect(document.querySelector('.block--won')).not.toBeNull()
      expect(h.pendingFrames()).toBe(1) // 只剩页面运镜那一拍，挖矿时间片已经收掉

      fireEvent.click(screen.getByRole('button', { name: '进入主页' }))
      const receipt = onLift.mock.calls[0][0] as GuestReceipt
      expect(receipt.bits).toBe(12)
      expectValidReceipt(receipt)
    } finally {
      h.restore()
    }
  })
})
