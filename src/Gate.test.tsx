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

  it('Enter 来自 .block 内部时不触发现场离场', () => {
    const onLift = vi.fn()
    render(<Gate onLift={onLift} onDone={vi.fn()} />)

    const block = screen.getByRole('button', { name: '区块 #0 DataStructure_Employment' })
    const title = block.querySelector('.block__title')
    expect(title).not.toBeNull()
    fireEvent.keyDown(title!, { key: 'Enter' })
    expect(onLift).not.toHaveBeenCalled()
  })

  it('离场中键盘、索引和切换入口都不再响应', () => {
    const onLift = vi.fn()
    const onBackToPortal = vi.fn()
    render(<Gate onLift={onLift} onDone={vi.fn()} onBackToPortal={onBackToPortal} />)

    fireEvent.click(screen.getByRole('button', { name: '进入主页' }))
    expect(onLift).toHaveBeenCalledOnce()
    expect(screen.getByRole('dialog', { name: '入场动画' })).toHaveClass('gate--lifting')

    const chips = within(screen.getByRole('navigation', { name: '区块索引' })).getAllByRole('button')
    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '切换入口' }))
    fireEvent.click(chips[0])

    expect(onBackToPortal).not.toHaveBeenCalled()
    expect(chips[0]).not.toHaveAttribute('aria-current')
    expect(chips[4]).toHaveAttribute('aria-current', 'true')
    expect(onLift).toHaveBeenCalledOnce()
  })

  it('离场后提前卸载会取消 onDone 定时器', () => {
    const onDone = vi.fn()
    const { unmount } = render(<Gate onLift={vi.fn()} onDone={onDone} />)

    fireEvent.click(screen.getByRole('button', { name: '进入主页' }))
    unmount()
    act(() => {
      vi.advanceTimersByTime(1100)
    })
    expect(onDone).not.toHaveBeenCalled()
  })
})

describe('Gate：正常动画入口的键盘守卫', () => {
  beforeEach(() => {
    window.matchMedia = (query: string) => makeMediaQuery(false, query)
  })

  it('Tab、修饰键和组合键不会快进，普通按键仍会快进', () => {
    render(<Gate onLift={vi.fn()} onDone={vi.fn()} />)
    const dialog = screen.getByRole('dialog', { name: '入场动画' })

    fireEvent.keyDown(window, { key: 'Tab' })
    fireEvent.keyDown(window, { key: 'Shift' })
    fireEvent.keyDown(window, { key: 'Control' })
    fireEvent.keyDown(window, { key: 'x', ctrlKey: true })
    expect(dialog).not.toHaveClass('gate--ready')

    fireEvent.keyDown(window, { key: 'x' })
    expect(dialog).toHaveClass('gate--ready')
  })

  it('Escape 回门扉，而不是快进或直接进入', () => {
    const onLift = vi.fn()
    const onBackToPortal = vi.fn()
    render(<Gate onLift={onLift} onDone={vi.fn()} onBackToPortal={onBackToPortal} />)

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onBackToPortal).toHaveBeenCalledOnce()
    expect(onLift).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: '入场动画' })).not.toHaveClass('gate--ready')
  })

  it('Worker 异步 error 后终止 Worker，并启动主线程降级挖矿', async () => {
    class FakeWorker {
      static instances: FakeWorker[] = []
      onmessage: ((e: MessageEvent) => void) | null = null
      onerror: ((e: ErrorEvent) => void) | null = null
      onmessageerror: ((e: MessageEvent) => void) | null = null
      postMessage = vi.fn()
      terminate = vi.fn()

      constructor() {
        FakeWorker.instances.push(this)
      }
    }

    vi.stubGlobal('Worker', FakeWorker)
    try {
      render(<Gate onLift={vi.fn()} onDone={vi.fn()} />)

      // 正常时间线最多约 4.3 秒进入挖矿；分段推进，让每个 step 的 effect 有机会排下一个定时器
      for (let i = 0; i < 40 && FakeWorker.instances.length === 0; i++) {
        act(() => {
          vi.advanceTimersByTime(200)
        })
      }
      expect(FakeWorker.instances).toHaveLength(1)
      const worker = FakeWorker.instances[0]
      expect(worker.postMessage).toHaveBeenCalledOnce()

      // 降级校准依赖真实流逝时间，切回真实计时器后再触发异步 error
      vi.useRealTimers()
      act(() => {
        worker.onerror?.(new ErrorEvent('error'))
      })
      expect(worker.terminate).toHaveBeenCalledOnce()

      await vi.waitFor(
        () => {
          expect(document.querySelector('.race__hash')?.textContent).toMatch(/^[0-9a-f]/)
        },
        { timeout: 1000, interval: 10 },
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
