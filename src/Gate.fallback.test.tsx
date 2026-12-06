import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import Gate from './components/Gate'
import { buildHistory, meetsTarget, minerHeader, visitorInput, type GuestReceipt } from './components/chain'
import { sha256, toHex } from './components/sha256'
import { makeMediaQuery } from './test/match-media'

/**
 * Gate 的降级挖矿路径：浏览器不支持 Web Worker 时（jsdom 里 Worker 未定义，
 * new Worker 直接抛 ReferenceError），组件回退到主线程 rAF 时间片继续挖矿。
 *
 * 时间线设计（全部确定、无真实等待）：
 *   - matchMedia 全不命中 → 走正常打字 → 网络成形 → 挖矿的完整时间线
 *   - 假 setTimeout 只驱动步进机；rAF 换成手动队列（fireFrame 一拍一个时间片），
 *     挖矿节奏完全受测试控制
 *   - performance.now mock 成每调用 +5ms：
 *     校准循环按假时间结束（rate ≈ 160 H/s → 难度夹到 10 bits），
 *     时间片的 3ms 预算每拍恰好一个 burst，1024 次期望尝试内必出块
 */

beforeEach(() => {
  window.matchMedia = (query: string) => makeMediaQuery(false, query)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})

afterEach(() => {
  Reflect.deleteProperty(document, 'hidden')
  vi.restoreAllMocks()
  vi.useRealTimers()
  window.matchMedia = (query: string) => makeMediaQuery(false, query)
  cleanup()
})

const RACE_NONCE = () =>
  [...document.querySelectorAll('.race__nonce')].map((el) => Number(el.textContent?.replace(/,/g, '')))

describe('Gate：Web Worker 不可用时的降级路径', () => {
  it('页面隐藏时暂停时间片，返回前台后以低难度完成', () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    let fakeNow = 0
    vi.spyOn(performance, 'now').mockImplementation(() => (fakeNow += 5))

    const origRaf = window.requestAnimationFrame
    const origCancel = window.cancelAnimationFrame
    const rafQueue = new Map<number, FrameRequestCallback>()
    let rafSeq = 0
    window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      rafQueue.set(++rafSeq, cb)
      return rafSeq
    }) as typeof window.requestAnimationFrame
    window.cancelAnimationFrame = ((id: number) => {
      rafQueue.delete(id)
    }) as typeof window.cancelAnimationFrame
    const fireFrame = () => {
      const frame = [...rafQueue.values()]
      rafQueue.clear()
      for (const cb of frame) cb(performance.now())
    }

    try {
      const onLift = vi.fn()
      render(<Gate onLift={onLift} onDone={vi.fn()} />)
      let guard = 0
      while (document.querySelectorAll('.block--live').length < 4 && guard++ < 200) {
        act(() => vi.advanceTimersByTime(100))
      }
      expect(document.querySelectorAll('.block--live')).toHaveLength(4)
      const before = RACE_NONCE()

      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      act(() => document.dispatchEvent(new Event('visibilitychange')))
      act(() => fireFrame())
      expect(RACE_NONCE()).toEqual(before)
      act(() => vi.advanceTimersByTime(12_000))
      expect(document.querySelector('.block--won')).toBeNull()

      Object.defineProperty(document, 'hidden', { configurable: true, value: false })
      act(() => document.dispatchEvent(new Event('visibilitychange')))
      expect(document.querySelector('.block--won')).not.toBeNull()

      act(() => vi.advanceTimersByTime(1400))
      fireEvent.click(screen.getByRole('button', { name: '进入主页' }))
      expect(onLift).toHaveBeenCalledWith(expect.objectContaining({ bits: 12 }))
    } finally {
      window.requestAnimationFrame = origRaf
      window.cancelAnimationFrame = origCancel
    }
  })

  it('挖矿超过 12 秒时以低难度完成', () => {
    let fakeNow = 0
    vi.spyOn(performance, 'now').mockImplementation(() => (fakeNow += 5))

    const origRaf = window.requestAnimationFrame
    const origCancel = window.cancelAnimationFrame
    window.requestAnimationFrame = (() => 1) as typeof window.requestAnimationFrame
    window.cancelAnimationFrame = (() => {}) as typeof window.cancelAnimationFrame

    try {
      const onLift = vi.fn()
      render(<Gate onLift={onLift} onDone={vi.fn()} />)
      let guard = 0
      while (document.querySelectorAll('.block--live').length < 4 && guard++ < 200) {
        act(() => vi.advanceTimersByTime(100))
      }
      expect(document.querySelectorAll('.block--live')).toHaveLength(4)

      act(() => vi.advanceTimersByTime(12_000))
      expect(document.querySelector('.block--won')).not.toBeNull()
      act(() => vi.advanceTimersByTime(1400))
      fireEvent.click(screen.getByRole('button', { name: '进入主页' }))
      expect(onLift).toHaveBeenCalledWith(expect.objectContaining({ bits: 12 }))
    } finally {
      window.requestAnimationFrame = origRaf
      window.cancelAnimationFrame = origCancel
    }
  })

  it('主线程时间片挖矿完整出块，凭证可独立验证', () => {
    const onLift = vi.fn()
    const onDone = vi.fn()

    // performance.now 每调用前进 5ms（假时间）
    let fakeNow = 0
    vi.spyOn(performance, 'now').mockImplementation(() => (fakeNow += 5))

    // rAF 换成手动队列：fireFrame() 跑一拍（含一次挖矿时间片）
    const origRaf = window.requestAnimationFrame
    const origCancel = window.cancelAnimationFrame
    const rafQueue = new Map<number, FrameRequestCallback>()
    let rafSeq = 0
    window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      rafQueue.set(++rafSeq, cb)
      return rafSeq
    }) as typeof window.requestAnimationFrame
    window.cancelAnimationFrame = ((id: number) => {
      rafQueue.delete(id)
    }) as typeof window.cancelAnimationFrame
    const fireFrame = () => {
      const frame = [...rafQueue.values()]
      rafQueue.clear()
      for (const cb of frame) cb(performance.now())
    }

    try {
      render(<Gate onLift={onLift} onDone={onDone} />)

      // 1) 走完打字 → 网络成形的步进时间线，直到四个候选区块出现（STEP_MINE）
      let guard = 0
      while (document.querySelectorAll('.block--live').length < 4 && guard++ < 200) {
        act(() => {
          vi.advanceTimersByTime(100)
        })
      }
      expect(document.querySelectorAll('.block--live')).toHaveLength(4)

      // 2) 降级路径已经接管：主线程时间片在推进——竞速读数在场且在涨，
      //    或者运气好已经出块（两者都证明降级挖矿真的在跑）
      act(() => {
        fireFrame()
      })
      if (document.querySelector('.block--won') === null) {
        const first = RACE_NONCE()
        expect(first).toHaveLength(4)
        let engaged = false
        for (let i = 0; i < 6; i++) {
          act(() => {
            fireFrame()
          })
          if (document.querySelector('.block--won')) break
          const now = RACE_NONCE()
          if (now.some((n, k) => n > first[k])) engaged = true
        }
        // 还没出块的话，时间片必然已推进过 nonce
        if (document.querySelector('.block--won') === null) {
          expect(engaged).toBe(true)

          // 降级读数与 Worker 协议一致：每行 hash 恰是该行当前 nonce 的真实摘要
          const tip = buildHistory()[3].hash
          const rows = [...document.querySelectorAll('.race > li')]
          for (const row of rows) {
            const id = row.querySelector('.race__id')?.textContent ?? ''
            const nonce = Number((row.querySelector('.race__nonce')?.textContent ?? '').replace(/,/g, ''))
            const hash = row.querySelector('.race__hash')?.textContent ?? ''
            expect(hash).toMatch(/^[0-9a-f]{64}$/)
            const head = minerHeader(visitorInput(), tip, id)
            expect(toHex(sha256(`${head}${nonce}`))).toBe(hash)
          }
        }
      }

      // 3) 挖到出块：胜者区块定格（10 bits，1024 次期望尝试内必然发生）
      // 帧数上限给得很宽：降级挖矿按时间片分配哈希，整套用例并行跑时单帧能算的次数
      // 会掉一个数量级，卡死 500 帧会在机器繁忙时假失败（真出不了块一样会超时失败）。
      guard = 0
      while (document.querySelector('.block--won') === null && guard++ < 4000) {
        act(() => {
          fireFrame()
        })
      }
      expect(document.querySelector('.block--won')).not.toBeNull()

      // 4) 胜者揭晓后推进到收尾（1300ms 停顿）
      act(() => {
        vi.advanceTimersByTime(1400)
      })
      const enter = screen.getByRole('button', { name: '进入主页' })
      expect(enter).toBeInTheDocument()

      // 5) 离场：凭证结构与 PoW 可独立验证
      fireEvent.click(enter)
      expect(onLift).toHaveBeenCalledTimes(1)
      const receipt = onLift.mock.calls[0][0] as GuestReceipt
      expect(receipt).not.toBeNull()
      expect(receipt.index).toBe(4)
      expect(receipt.bits).toBeGreaterThanOrEqual(10) // 降级路径用校准算力定的难度
      expect(receipt.miner).toMatch(/^[0-9a-f]{4}$/)

      const tip = buildHistory()[3].hash
      const head = minerHeader(visitorInput(), tip, receipt.miner)
      const words = sha256(`${head}${receipt.nonce}`)
      expect(toHex(words)).toBe(receipt.hash)
      expect(meetsTarget(words, receipt.bits)).toBe(true)

      // 6) 幕布过渡后卸载
      act(() => {
        vi.advanceTimersByTime(1100)
      })
      expect(onDone).toHaveBeenCalledTimes(1)
    } finally {
      window.requestAnimationFrame = origRaf
      window.cancelAnimationFrame = origCancel
    }
  })
})


/** 给 G4 测试安装可手动驱动的假时间与 rAF；返回恢复函数 */
function installManualClock() {
  let fakeNow = 0
  vi.spyOn(performance, 'now').mockImplementation(() => (fakeNow += 5))

  const origRaf = window.requestAnimationFrame
  const origCancel = window.cancelAnimationFrame
  const rafQueue = new Map<number, FrameRequestCallback>()
  let rafSeq = 0
  window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    rafQueue.set(++rafSeq, cb)
    return rafSeq
  }) as typeof window.requestAnimationFrame
  window.cancelAnimationFrame = ((id: number) => {
    rafQueue.delete(id)
  }) as typeof window.cancelAnimationFrame

  const restore = () => {
    window.requestAnimationFrame = origRaf
    window.cancelAnimationFrame = origCancel
  }
  return { restore }
}

/** 走完打字与网络成形，进入 STEP_MINE（四个候选矿工块出现） */
function advanceToMining() {
  let guard = 0
  while (document.querySelectorAll('.block--live').length < 4 && guard++ < 200) {
    act(() => {
      vi.advanceTimersByTime(100)
    })
  }
  expect(document.querySelectorAll('.block--live')).toHaveLength(4)
}

/** 从已定胜者的 Gate 点击「进入主页」，返回可验证凭证 */
function liftAndReadReceipt(onLift: ReturnType<typeof vi.fn>): GuestReceipt {
  act(() => {
    vi.advanceTimersByTime(1400)
  })
  fireEvent.click(screen.getByRole('button', { name: '进入主页' }))
  expect(onLift).toHaveBeenCalledTimes(1)
  const receipt = onLift.mock.calls[0][0] as GuestReceipt
  const tip = buildHistory()[3].hash
  const head = minerHeader(visitorInput(), tip, receipt.miner)
  const words = sha256(`${head}${receipt.nonce}`)
  expect(toHex(words)).toBe(receipt.hash)
  expect(meetsTarget(words, receipt.bits)).toBe(true)
  return receipt
}

describe('Gate：后台与总时长保护（G4）', () => {
  it('页面 hidden 时停挖矿，visible 后用快进难度立即补齐且凭证可验证', () => {
    const onLift = vi.fn()
    const { restore } = installManualClock()
    try {
      render(<Gate onLift={onLift} onDone={vi.fn()} />)
      advanceToMining()
      expect(document.querySelector('.block--won')).toBeNull()

      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(document.querySelector('.block--won')).toBeNull()

      Object.defineProperty(document, 'hidden', { configurable: true, value: false })
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(document.querySelector('.block--won')).not.toBeNull()

      const receipt = liftAndReadReceipt(onLift)
      expect(receipt.bits).toBe(12) // FAST_BITS
    } finally {
      restore()
    }
  })

  it('挖矿超过 12 秒未出块时，用快进难度兜底补齐', () => {
    const onLift = vi.fn()
    const { restore } = installManualClock()
    try {
      render(<Gate onLift={onLift} onDone={vi.fn()} />)
      advanceToMining()
      expect(document.querySelector('.block--won')).toBeNull()

      act(() => {
        vi.advanceTimersByTime(12_000)
      })
      expect(document.querySelector('.block--won')).not.toBeNull()

      const receipt = liftAndReadReceipt(onLift)
      expect(receipt.bits).toBe(12) // FAST_BITS
    } finally {
      restore()
    }
  })
})
