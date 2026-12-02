import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import Gate from './components/Gate'
import { buildHistory, meetsTarget, minerHeader, visitorInput, type GuestReceipt } from './components/chain'
import { sha256, toHex } from './components/sha256'
import { makeMediaQuery } from './test/match-media'

/**
 * Gate 的端到端测试只走「减弱动效」路径：
 * prefers-reduced-motion 命中时组件同步快进到收尾，
 * 不需要 Canvas / Web Worker / rAF，jsdom 里就能完整跑通，
 * 且挖出的凭证能用链的规则独立验证——这是最关键的回归点。
 *
 * 正常动画路径（打字 → 网络成形 → Worker 挖矿 → 运镜）依赖
 * 真实渲染管线，由链 / 网络 / Worker 的单元测试分别覆盖其逻辑。
 */

beforeEach(() => {
  // 只有 prefers-reduced-motion 命中，其余查询（pointer: fine 等）都不命中
  window.matchMedia = (query: string) => makeMediaQuery(query.includes('prefers-reduced-motion'), query)
  vi.useFakeTimers()
})

afterEach(() => {
  window.matchMedia = (query: string) => makeMediaQuery(false, query)
  vi.useRealTimers()
  cleanup()
})

/** 用链的规则独立验证一张访客凭证（不信任组件，重新算一遍） */
function verifyReceipt(receipt: GuestReceipt) {
  const tip = buildHistory()[3].hash
  const head = minerHeader(visitorInput(), tip, receipt.miner)
  const words = sha256(`${head}${receipt.nonce}`)
  expect(toHex(words)).toBe(receipt.hash)
  expect(meetsTarget(words, receipt.bits)).toBe(true)
}

describe('Gate：减弱动效路径', () => {
  it('直接跳到收尾：进入按钮在场，挖出的凭证结构完整且可独立验证', () => {
    const onLift = vi.fn()
    const onDone = vi.fn()
    render(<Gate onLift={onLift} onDone={onDone} />)

    expect(screen.getByRole('dialog', { name: '入场动画' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '进入主页' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '进入主页' }))
    expect(onLift).toHaveBeenCalledTimes(1)

    const receipt = onLift.mock.calls[0][0]
    expect(receipt).not.toBeNull()
    expect(receipt!.index).toBe(4)
    expect(receipt!.bits).toBe(12) // FAST_BITS：快进时的固定低难度
    expect(receipt!.miner).toMatch(/^[0-9a-f]{4}$/)
    expect(receipt!.nonce).toBeGreaterThanOrEqual(0)
    verifyReceipt(receipt!)

    // 幕布过渡结束（LIFT_MS = 1100ms）后通知父组件卸载
    act(() => {
      vi.advanceTimersByTime(1100)
    })
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('「直接进入」同样带上凭证离场', () => {
    const onLift = vi.fn()
    render(<Gate onLift={onLift} onDone={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: '直接进入' }))
    expect(onLift).toHaveBeenCalledTimes(1)
    const receipt = onLift.mock.calls[0][0]
    expect(receipt).not.toBeNull()
    verifyReceipt(receipt!)
  })

  it('传了 onBackToPortal 时渲染「切换入口」并回调，不影响离场凭证', () => {
    const onBackToPortal = vi.fn()
    render(<Gate onLift={vi.fn()} onDone={vi.fn()} onBackToPortal={onBackToPortal} />)

    fireEvent.click(screen.getByRole('button', { name: '切换入口' }))
    expect(onBackToPortal).toHaveBeenCalledOnce()
    // 直接进入仍然可用
    expect(screen.getByRole('button', { name: '直接进入' })).toBeInTheDocument()
  })

  it('ready 状态下按 Enter 也能进入', () => {
    const onLift = vi.fn()
    render(<Gate onLift={onLift} onDone={vi.fn()} />)

    fireEvent.keyDown(window, { key: 'Enter' })
    expect(onLift).toHaveBeenCalledTimes(1)
    expect(onLift.mock.calls[0][0]).not.toBeNull()
  })

  it('区块索引条完整：5 个翻看按钮（4 个预挖块 + 1 个访客块）', () => {
    render(<Gate onLift={vi.fn()} onDone={vi.fn()} />)
    const chips = within(screen.getByRole('navigation', { name: '区块索引' })).getAllByRole('button')
    expect(chips).toHaveLength(5)
    // 访客块（#4）默认被选中
    expect(chips[4]).toHaveAttribute('aria-current', 'true')
  })
})

describe('Gate：Worker 运行时失败的自愈', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it(
    'Worker onerror → 终止并转入主线程降级，用户仍可带有效凭证进入',
    { timeout: 20000 },
    async () => {
      // 正常动画路径：所有媒体查询都不命中（非减弱动效）；
      // 这条路径依赖真实时钟推进时间线与 rAF，覆盖掉 beforeEach 的假时钟
      window.matchMedia = (query: string) => makeMediaQuery(false, query)
      vi.useRealTimers()

      class FakeWorker {
        static created: FakeWorker[] = []
        onmessage: ((e: { data: unknown }) => void) | null = null
        onerror: ((e: unknown) => void) | null = null
        terminated = false
        constructor(_url: unknown, _opts: unknown) {
          FakeWorker.created.push(this)
        }
        // 模拟脚本加载/运行失败：发消息后立即派发 error 事件
        postMessage() {
          this.onerror?.(new Error('worker failed'))
        }
        terminate() {
          this.terminated = true
        }
      }
      vi.stubGlobal('Worker', FakeWorker)

      const onLift = vi.fn()
      const onDone = vi.fn()
      render(<Gate onLift={onLift} onDone={onDone} />)

      // 走完打字 + 网络成形时间线（约 4s），Worker 在挖矿步被创建
      await vi.waitFor(
        () => {
          expect(FakeWorker.created).toHaveLength(1)
        },
        { timeout: 15000, interval: 100 },
      )

      // 出错后立即被终止，而不是永远等不到消息
      expect(FakeWorker.created[0].terminated).toBe(true)

      // 主线程降级已接管：HUD 从「校准算力中…」进入实时竞速读数（或已直接挖出）
      await vi.waitFor(
        () => {
          expect(screen.queryByText('校准算力中…')).toBeNull()
        },
        { timeout: 5000, interval: 50 },
      )
      expect(screen.getByText(/目标 <|秒挖出/)).toBeInTheDocument()

      // 用户始终有兜底：任意键快进（或已 ready 时直接 Enter 掀幕）→ 带可独立验证的凭证离场
      act(() => {
        fireEvent.keyDown(window, { key: 'Enter' })
      })
      if (onLift.mock.calls.length === 0) {
        fireEvent.click(screen.getByRole('button', { name: '进入主页' }))
      }
      expect(onLift).toHaveBeenCalledTimes(1)
      const receipt = onLift.mock.calls[0][0]
      expect(receipt).not.toBeNull()
      verifyReceipt(receipt!)
    },
  )
})
