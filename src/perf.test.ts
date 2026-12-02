import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { createElement, useEffect } from 'react'
import { createHash } from 'node:crypto'
import { buildWorld, type Peer, type Point, type World } from './components/network'
import { createPrefixHasher, sha256, toHex } from './components/sha256'
import './components/mine.worker'
import type { MineWorkerMessage, MineWorkerRequest } from './components/mine.worker'
import Gate from './components/Gate'
import { useHeroParallax } from './components/useHeroParallax'
import { makeMediaQuery } from './test/match-media'

/**
 * Q3 性能审计的配套测试：
 *   1. network 空间网格近邻 vs 暴力最近邻的结果一致性（固定种子可复现）
 *   2. mine.worker 的 progress 节流与 runToken 作废（停止后不再产出）
 *   3. sha256 增量哈希（midstate）与一次性结果一致、toHex 对照 Node crypto
 *   4. Gate 的 rAF 在页面 hidden 时停帧、恢复可见时重启
 *   5. useHeroParallax 的 pointer:fine 门控与不可见时停帧
 */

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.matchMedia = (query: string) => makeMediaQuery(false, query)
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
})

const dist2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
const edgeKey = (a: Point, b: Point) =>
  [a.x, a.y, b.x, b.y].join(',') < [b.x, b.y, a.x, a.y].join(',')
    ? [a.x, a.y, b.x, b.y].join(',')
    : [b.x, b.y, a.x, a.y].join(',')

/** 暴力最近邻：与 network.ts 里 allNearest 同款逻辑 */
function bruteNearest(peers: Peer[], p: Point, n: number) {
  return peers
    .filter((q) => q !== p)
    .sort((m, k) => dist2(p, m) - dist2(p, k))
    .slice(0, n)
}

/** 用暴力解法重建期望连线集合（无序端点键），与 buildWorld 产出的 edges 比较 */
function expectedEdgeKeys(w: World): Set<string> {
  const keys = new Set<string>()
  const add = (a: Point, b: Point) => keys.add(edgeKey(a, b))
  for (const p of w.peers) for (const q of bruteNearest(w.peers, p, 2)) add(p, q)
  for (const b of w.blocks) for (const q of bruteNearest(w.peers, b, 3)) add(b, q)
  for (const m of w.miners) for (const q of bruteNearest(w.peers, m, 2)) add(m, q)
  return keys
}

describe('network：空间网格近邻与暴力解法一致', () => {
  for (const seed of [1, 42, 1234, 987654321]) {
    for (const portrait of [false, true]) {
      it(`种子 ${seed} / ${portrait ? '竖屏' : '横屏'}：连线集合与暴力最近邻完全一致`, () => {
        const w = buildWorld(portrait, seed)
        const expected = expectedEdgeKeys(w)
        const actual = new Set(w.edges.map((e) => edgeKey(e.a, e.b)))
        // 网格加速不允许改变结果：不多连、不少连
        expect(actual).toEqual(expected)
      })
    }
  }

  it('撒点阶段网格避让与暴力避让等价：任意种子节点间距都守住 90px', () => {
    for (let seed = 0; seed < 30; seed++) {
      const w = buildWorld(seed % 2 === 0, seed * 7919)
      for (let i = 0; i < w.peers.length; i++) {
        for (let j = i + 1; j < w.peers.length; j++) {
          expect(dist2(w.peers[i], w.peers[j])).toBeGreaterThanOrEqual(90 * 90)
        }
      }
    }
  })
})

describe('mine.worker：节流与停止契约', () => {
  type Handler = (e: { data: MineWorkerRequest }) => void
  const handler = () => (globalThis as unknown as { onmessage: Handler }).onmessage

  it('progress 推送被节流在约 80ms 一档，而不是每拍都推', async () => {
    const posted: MineWorkerMessage[] = []
    const original = window.postMessage
    window.postMessage = ((msg: MineWorkerMessage) => {
      posted.push(msg)
    }) as typeof window.postMessage
    try {
      handler()({
        data: {
          heads: ['throttle-a\n', 'throttle-b\n'],
          mineSeconds: 1e9, // 难度拉满，确保不出 won
          retargetAfterMs: 1e9,
          retargetEveryMs: 1e9,
          fastBits: 8,
        },
      })
      // 观察 400ms：80ms 节流最多约 6 条；若退回 45ms 档会有约 9 条
      await new Promise((r) => setTimeout(r, 400))
      const progress = posted.filter((m) => m.type === 'progress')
      expect(progress.length).toBeGreaterThan(0)
      expect(progress.length).toBeLessThanOrEqual(8)
    } finally {
      // 新开一局作废当前循环，避免泄漏到后续用例（要在恢复 postMessage 之前发）
      handler()({
        data: {
          heads: ['x'],
          mineSeconds: 0.001,
          retargetAfterMs: 1e9,
          retargetEveryMs: 1e9,
          fastBits: 8,
        },
      })
      window.postMessage = original
    }
  })

  it('won 之后旧循环被 runToken 作废，消息流彻底安静', async () => {
    const posted: MineWorkerMessage[] = []
    const original = window.postMessage
    window.postMessage = ((msg: MineWorkerMessage) => {
      posted.push(msg)
    }) as typeof window.postMessage
    try {
      const heads = ['quiet-a\n', 'quiet-b\n', 'quiet-c\n', 'quiet-d\n']
      handler()({
        data: {
          heads,
          mineSeconds: 0.002, // 毫秒级出块
          retargetAfterMs: 80,
          retargetEveryMs: 30,
          fastBits: 8,
        },
      })
      await vi.waitFor(
        () => {
          expect(posted.at(-1)?.type).toBe('won')
        },
        { timeout: 5000, interval: 10 },
      )
      const countAtWon = posted.length
      await new Promise((r) => setTimeout(r, 200))
      expect(posted.length).toBe(countAtWon)
    } finally {
      window.postMessage = original
    }
  })
})

describe('sha256：增量哈希与一次性结果一致，toHex 对照 Node crypto', () => {
  const nodeSha256Hex = (msg: string) => createHash('sha256').update(msg, 'utf8').digest('hex')

  it('toHex(sha256(msg)) 与 Node crypto 逐十六进制一致（含多字节字符）', () => {
    const samples = ['', 'abc', 'ssh guest@dbexy.me', '区块链开场动画，访客块 #4', 'a'.repeat(200)]
    for (const s of samples) {
      expect(toHex(sha256(s))).toBe(nodeSha256Hex(s))
    }
  })

  it('createPrefixHasher 增量更新与一次性 sha256 一致（含跨 64 字节块的长前缀）', () => {
    const prefixes = [
      'short',
      'x'.repeat(63), // 尾部刚好塞进一个块
      'y'.repeat(64), // 恰好一个完整块
      'z'.repeat(120), // 一个完整块 + 尾部，触发双块尾部路径
      '头'.repeat(40), // 多字节字符凑满前缀
    ]
    for (const prefix of prefixes) {
      const hasher = createPrefixHasher(prefix)
      for (const nonce of [0, 1, 7, 123456, 2 ** 31 - 1]) {
        expect(toHex(hasher.hash(nonce))).toBe(nodeSha256Hex(`${prefix}${nonce}`))
      }
    }
  })
})

describe('Gate：rAF 停帧调度', () => {
  const setHidden = (hidden: boolean) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  }

  it('页面 hidden 时立即停帧，恢复可见时重启', async () => {
    window.matchMedia = (query: string) => makeMediaQuery(false, query)
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame')

    render(createElement(Gate, { onLift: () => {}, onDone: () => {} }))
    // 等挂载后的几拍跑完
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30))
    })
    rafSpy.mockClear()

    // 隐藏页面：之后不再排新帧（若有待约帧会被同事件取消）
    setHidden(true)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60))
    })
    expect(rafSpy).not.toHaveBeenCalled()

    // 恢复可见：允许重新排帧
    setHidden(false)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(rafSpy).toHaveBeenCalled()
  })
})

describe('useHeroParallax：指针门控与停帧', () => {
  type IOCallback = (entries: { isIntersecting: boolean }[]) => void
  let ioCallback: IOCallback | null = null
  class FakeIO {
    constructor(cb: IOCallback) {
      ioCallback = cb
    }
    observe() {}
    disconnect() {}
  }

  function Harness() {
    const { rootRef, mediaRef } = useHeroParallax<HTMLDivElement>()
    useEffect(() => {
      // 让 effect 顺序固定：hook 先跑
    }, [])
    return createElement(
      'div',
      { ref: rootRef },
      createElement('div', { ref: mediaRef }),
    )
  }

  it('pointer: coarse（触摸设备）时完全不启动 rAF', async () => {
    window.matchMedia = (query: string) =>
      makeMediaQuery(query.includes('pointer: fine'), query)
    window.IntersectionObserver = FakeIO as unknown as typeof IntersectionObserver
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame')
    const { container } = render(createElement(Harness))
    const root = container.firstElementChild as HTMLElement
    const media = root.firstElementChild as HTMLElement
    act(() => {
      root.dispatchEvent(new PointerEvent('pointermove', { clientX: 10, clientY: 10, bubbles: true }))
    })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30))
    })
    expect(rafSpy).not.toHaveBeenCalled()
    expect(media.style.transform).toBe('')
  })

  it('pointer: fine 且可见时 pointermove 驱动 transform 直写；IO 不可见时停帧', async () => {
    window.matchMedia = (query: string) =>
      makeMediaQuery(query.includes('pointer: fine'), query)
    window.IntersectionObserver = FakeIO as unknown as typeof IntersectionObserver
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame')
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame')
    const { container } = render(createElement(Harness))
    const root = container.firstElementChild as HTMLElement
    const media = root.firstElementChild as HTMLElement

    // 先报告可见，再移动指针
    act(() => {
      ioCallback?.([{ isIntersecting: true }])
    })
    act(() => {
      root.dispatchEvent(new PointerEvent('pointermove', { clientX: 400, clientY: 10, bubbles: true }))
    })
    expect(rafSpy).toHaveBeenCalled()
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50))
    })
    expect(media.style.transform).toContain('translate3d')

    // 离开视口：停帧
    rafSpy.mockClear()
    act(() => {
      ioCallback?.([{ isIntersecting: false }])
    })
    expect(cancelSpy).toHaveBeenCalled()
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50))
    })
    expect(rafSpy).not.toHaveBeenCalled()
  })
})
