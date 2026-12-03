import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import Gate from './components/Gate'
import { buildHistory, meetsTarget, minerHeader, visitorInput, type GuestReceipt } from './components/chain'
import { buildWorld } from './components/network'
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
    expect(screen.getByRole('status')).toHaveTextContent('区块已挖出，按 Enter 进入')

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

  it('挂起时不会响应键盘或指针输入', () => {
    window.matchMedia = (query: string) => makeMediaQuery(false, query)
    const onLift = vi.fn()
    const { container } = render(
      <Gate onLift={onLift} onDone={vi.fn()} suspended />,
    )
    const gate = screen.getByRole('dialog', { name: '入场动画' })

    expect(gate).toHaveAttribute('inert')
    fireEvent.keyDown(window, { key: 'Enter' })
    fireEvent.click(gate)
    fireEvent.click(screen.getByRole('button', { name: '进入主页' }))
    expect(container.querySelector('.gate--ready')).toBeNull()
    expect(onLift).not.toHaveBeenCalled()
  })

  it('双指捏合时分别捕获两个指针', () => {
    render(<Gate onLift={vi.fn()} onDone={vi.fn()} />)
    const gate = screen.getByRole('dialog', { name: '入场动画' })
    const capture = vi.fn()
    Object.defineProperty(gate, 'setPointerCapture', { configurable: true, value: capture })

    fireEvent.pointerDown(gate, { pointerId: 11, clientX: 100, clientY: 100 })
    fireEvent.pointerDown(gate, { pointerId: 22, clientX: 200, clientY: 100 })

    expect(capture).toHaveBeenCalledTimes(2)
    expect(capture).toHaveBeenNthCalledWith(1, 11)
    expect(capture).toHaveBeenNthCalledWith(2, 22)
  })

  it('系统在开场期间启用减弱动效时立即结束动画', () => {
    let matches = false
    let onChange: ((event: MediaQueryListEvent) => void) | undefined
    const media = {
      matches,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: (_type: 'change', listener: (event: MediaQueryListEvent) => void) => {
        onChange = listener
      },
      removeEventListener: () => {
        onChange = undefined
      },
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    } as MediaQueryList
    window.matchMedia = ((query: string) =>
      query.includes('prefers-reduced-motion') ? media : makeMediaQuery(false, query)) as typeof window.matchMedia

    render(<Gate onLift={vi.fn()} onDone={vi.fn()} />)
    const gate = screen.getByRole('dialog', { name: '入场动画' })
    expect(gate).not.toHaveClass('gate--ready')

    matches = true
    act(() => onChange?.({ matches } as MediaQueryListEvent))
    expect(gate).toHaveClass('gate--ready')
  })

  it('网络成形前旋转屏幕时按新方向重建世界版面', () => {
    const widthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    const heightDescriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight')
    window.matchMedia = (query: string) => makeMediaQuery(false, query)
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 })
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.25)
    const landscape = buildWorld(false, 0x40000000)

    try {
      const { container } = render(<Gate onLift={vi.fn()} onDone={vi.fn()} />)
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 844 })
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 390 })
      act(() => window.dispatchEvent(new Event('resize')))

      let guard = 0
      while (!container.querySelector('.world .block') && guard++ < 40) {
        act(() => vi.advanceTimersByTime(100))
      }
      const firstBlock = container.querySelector<HTMLButtonElement>('.world .block')
      expect(firstBlock).not.toBeNull()
      expect(firstBlock?.style.left).toBe(`${landscape.blocks[0].x}px`)
      expect(firstBlock?.style.top).toBe(`${landscape.blocks[0].y}px`)
    } finally {
      if (widthDescriptor) Object.defineProperty(window, 'innerWidth', widthDescriptor)
      else Reflect.deleteProperty(window, 'innerWidth')
      if (heightDescriptor) Object.defineProperty(window, 'innerHeight', heightDescriptor)
      else Reflect.deleteProperty(window, 'innerHeight')
      random.mockRestore()
    }
  })

  it.each([
    ['Tab', false, false, false, false, false],
    ['Shift', false, false, false, false, false],
    ['r', true, false, false, false, false],
    ['r', false, true, false, false, false],
    ['r', false, false, true, false, false],
    ['Enter', false, false, false, false, true],
    ['Enter', false, false, false, true, false],
    [' ', false, false, false, false, true],
    ['Escape', false, false, false, false, true],
  ])(
    '未完成时按 %s（修饰键：%s/%s/%s/%s）仅允许明确的快进键',
    (key, metaKey, ctrlKey, altKey, shiftKey, shouldSkip) => {
      window.matchMedia = (query: string) => makeMediaQuery(false, query)
      render(<Gate onLift={vi.fn()} onDone={vi.fn()} />)
      const gate = screen.getByRole('dialog', { name: '入场动画' })

      fireEvent.keyDown(window, { key, metaKey, ctrlKey, altKey, shiftKey })
      expect(gate.classList.contains('gate--ready')).toBe(shouldSkip)
    },
  )

  it('区块索引条完整：5 个翻看按钮（4 个预挖块 + 1 个访客块）', () => {
    render(<Gate onLift={vi.fn()} onDone={vi.fn()} />)
    const chips = within(screen.getByRole('navigation', { name: '区块索引' })).getAllByRole('button')
    expect(chips).toHaveLength(5)
    // 访客块（#4）默认被选中
    expect(chips[4]).toHaveAttribute('aria-current', 'true')
  })
})

describe('Gate：键盘翻看', () => {
  it('ready 后方向键翻看区块，索引循环到队尾', () => {
    render(<Gate onLift={vi.fn()} onDone={vi.fn()} />)
    const chips = within(screen.getByRole('navigation', { name: '区块索引' })).getAllByRole('button')

    // 默认聚焦访客块 #4
    expect(chips[4]).toHaveAttribute('aria-current', 'true')

    // → 从 #4 循环到 #0
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(chips[0]).toHaveAttribute('aria-current', 'true')
    expect(chips[4]).not.toHaveAttribute('aria-current')

    // ↓ 等价于 →
    fireEvent.keyDown(window, { key: 'ArrowDown' })
    expect(chips[1]).toHaveAttribute('aria-current', 'true')

    // ← 从 #1 回到 #0，再 ← 循环到 #4
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(chips[0]).toHaveAttribute('aria-current', 'true')
    fireEvent.keyDown(window, { key: 'ArrowUp' })
    expect(chips[4]).toHaveAttribute('aria-current', 'true')
  })
})

describe('Gate：离场生命周期', () => {
  it('离场途中被卸载时不再补发 onDone（否则会把刚回的门扉关掉）', () => {
    const onLift = vi.fn()
    const onDone = vi.fn()
    const { unmount } = render(<Gate onLift={onLift} onDone={onDone} onBackToPortal={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: '直接进入' }))
    expect(onLift).toHaveBeenCalledTimes(1)

    // 幕布还在收（LIFT_MS 未到）就被卸载：等价于这期间点了「切换入口」
    unmount()
    act(() => {
      vi.advanceTimersByTime(1100)
    })
    expect(onDone).not.toHaveBeenCalled()
  })
})


describe('Gate：快进键口径（G3）', () => {
  const motionEnabled = () => {
    window.matchMedia = (query: string) => makeMediaQuery(false, query)
  }

  it.each([' ', 'Enter', 'Escape'])('未 ready 时按 %s 会快进', (key) => {
    motionEnabled()
    render(<Gate onLift={vi.fn()} onDone={vi.fn()} />)
    expect(document.querySelector('.gate__bar')).toHaveClass('gate__wait')
    fireEvent.keyDown(window, { key })
    expect(document.querySelector('.gate__bar')).toHaveClass('gate__in')
  })

  it.each([
    [{ key: 'Tab' }],
    [{ key: 'Shift' }],
    [{ key: 'a' }],
    [{ key: 'Enter', shiftKey: true }],
    [{ key: 'r', metaKey: true }],
    [{ key: 'Enter', ctrlKey: true }],
    [{ key: 'Escape', altKey: true }],
  ])('未 ready 时 %j 不快进', (init) => {
    motionEnabled()
    render(<Gate onLift={vi.fn()} onDone={vi.fn()} />)
    fireEvent.keyDown(window, init)
    expect(document.querySelector('.gate__bar')).toHaveClass('gate__wait')
  })
})

describe('Gate：索引层压顶挂起（G2）', () => {
  it('suspended 时根节点 inert，ready 的 Enter 不再触发出场', () => {
    const onLift = vi.fn()
    render(<Gate onLift={onLift} onDone={vi.fn()} suspended />)
    expect(screen.getByRole('dialog', { name: '入场动画' })).toHaveAttribute('inert')
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(onLift).not.toHaveBeenCalled()
  })

  it('suspended 时未 ready 的点击与空格也不快进', () => {
    window.matchMedia = (query: string) => makeMediaQuery(false, query)
    render(<Gate onLift={vi.fn()} onDone={vi.fn()} suspended />)
    const dialog = screen.getByRole('dialog', { name: '入场动画' })
    fireEvent.keyDown(window, { key: ' ' })
    fireEvent.click(dialog)
    expect(document.querySelector('.gate__bar')).toHaveClass('gate__wait')
  })
})
