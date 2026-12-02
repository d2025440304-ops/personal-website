import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import LifeGate from './components/LifeGate'
import StudyGate from './components/StudyGate'
import ThoughtsGate from './components/ThoughtsGate'
import { LIFE_GATE_FRAMES } from './data/life'
import { STUDY_GATE_GRAPH } from './data/study'
import { THOUGHTS_FRAGMENTS } from './data/thoughts'
import { makeMediaQuery } from './test/match-media'

/**
 * 三个频道主题门（生活 / 学习 / 感悟）共享同一份契约，用同一套用例驱动：
 *   - 减弱动效（prefers-reduced-motion）时同步定格到 ready，Canvas 画不出也不影响交互
 *   - ready 后可翻看条目（chips + 方向键），Enter / 进入按钮 / 直接进入 都能离场
 *   - 离场流程：onLift 同步触发，LIFT_MS(1100ms) 后 onDone
 *   - 「切换入口」回门扉（onBackToPortal）
 * 正常动画路径（Canvas rAF 绘制）依赖真实渲染管线，不在这里测。
 */

type GateProps = {
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

const LIFT_MS = 1100 // 三个门的离场过渡时长一致

const cases = [
  {
    name: 'LifeGate（暗室胶片）',
    Gate: LifeGate,
    dialogLabel: '生活开场：暗室胶片曝光',
    enterLabel: '进入生活',
    chipsLabel: '切换底片帧',
    chipsCount: LIFE_GATE_FRAMES.length,
  },
  {
    name: 'StudyGate（知识脉络）',
    Gate: StudyGate,
    dialogLabel: '学习开场：知识脉络点亮',
    enterLabel: '进入学习',
    chipsLabel: '切换知识主线',
    chipsCount: STUDY_GATE_GRAPH.length,
  },
  {
    name: 'ThoughtsGate（光波涟漪）',
    Gate: ThoughtsGate,
    dialogLabel: '感悟开场：光波涟漪凝聚',
    enterLabel: '进入感悟',
    chipsLabel: '切换短札',
    chipsCount: Math.min(THOUGHTS_FRAGMENTS.length, 4),
  },
] as const

beforeEach(() => {
  // 只有 prefers-reduced-motion 命中：门同步定格，jsdom 里没有 Canvas 也能走完交互
  window.matchMedia = (query: string) => makeMediaQuery(query.includes('prefers-reduced-motion'), query)
  vi.useFakeTimers()
})

afterEach(() => {
  window.matchMedia = (query: string) => makeMediaQuery(false, query)
  vi.useRealTimers()
  cleanup()
})

describe.each(cases)('$name：减弱动效下的离场契约', ({ Gate, dialogLabel, enterLabel, chipsLabel, chipsCount }) => {
  const setup = () => {
    const onLift = vi.fn()
    const onDone = vi.fn()
    const onBackToPortal = vi.fn()
    const props: GateProps = { onLift, onDone, onBackToPortal }
    const view = render(<Gate {...props} />)
    // reduced 路径用 setTimeout(0) 置 ready
    act(() => {
      vi.advanceTimersByTime(0)
    })
    return { onLift, onDone, onBackToPortal, unmount: view.unmount }
  }

  const chipsNav = () => screen.getByRole('navigation', { name: chipsLabel })
  const barClass = () => document.querySelector('.tgate__bar')?.className ?? ''

  it('是对话框，减弱动效下立即定格到 ready', () => {
    setup()
    expect(screen.getByRole('dialog', { name: dialogLabel })).toBeInTheDocument()
    expect(barClass()).toContain('tgate__bar--ready')
  })

  it('chips 数量与数据一致，默认选中第一项', () => {
    setup()
    const chips = within(chipsNav()).getAllByRole('button')
    expect(chips).toHaveLength(chipsCount)
    expect(chips[0]).toHaveAttribute('aria-current', 'true')
  })

  it('点 chip 切换选中项', () => {
    setup()
    const chips = within(chipsNav()).getAllByRole('button')
    fireEvent.click(chips[1])
    expect(chips[1]).toHaveAttribute('aria-current', 'true')
    expect(chips[0]).not.toHaveAttribute('aria-current')
  })

  it('方向键切换选中项', () => {
    setup()
    const chips = within(chipsNav()).getAllByRole('button')
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(chips[1]).toHaveAttribute('aria-current', 'true')
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(chips[0]).toHaveAttribute('aria-current', 'true')
  })

  it('点进入按钮：onLift 同步触发，LIFT_MS 后 onDone', () => {
    const { onLift, onDone } = setup()
    fireEvent.click(screen.getByRole('button', { name: enterLabel }))
    expect(onLift).toHaveBeenCalledOnce()
    act(() => {
      vi.advanceTimersByTime(LIFT_MS)
    })
    expect(onDone).toHaveBeenCalledOnce()
  })

  it('「直接进入」同样走完整的离场流程', () => {
    const { onLift, onDone } = setup()
    fireEvent.click(screen.getByRole('button', { name: '直接进入' }))
    expect(onLift).toHaveBeenCalledOnce()
    act(() => {
      vi.advanceTimersByTime(LIFT_MS)
    })
    expect(onDone).toHaveBeenCalledOnce()
  })

  it('ready 后按 Enter 离场', () => {
    const { onLift } = setup()
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(onLift).toHaveBeenCalledOnce()
  })

  it('「切换入口」回调 onBackToPortal，不影响离场回调', () => {
    const { onLift, onBackToPortal } = setup()
    fireEvent.click(screen.getByRole('button', { name: '切换入口' }))
    expect(onBackToPortal).toHaveBeenCalledOnce()
    expect(onLift).not.toHaveBeenCalled()
  })

  it('Escape 回门扉，Enter 来自 chip 时不重复触发离场', () => {
    const { onLift, onBackToPortal } = setup()
    const chips = within(chipsNav()).getAllByRole('button')

    fireEvent.keyDown(chips[0], { key: 'Enter' })
    expect(onLift).not.toHaveBeenCalled()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onBackToPortal).toHaveBeenCalledOnce()
    expect(onLift).not.toHaveBeenCalled()
  })

  it('Tab 与带修饰键的方向键不触发门内切换，普通方向键仍可用', () => {
    setup()
    const chips = within(chipsNav()).getAllByRole('button')

    fireEvent.keyDown(window, { key: 'Tab' })
    fireEvent.keyDown(window, { key: 'ArrowRight', ctrlKey: true })
    fireEvent.keyDown(window, { key: 'ArrowRight', shiftKey: true })
    expect(chips[0]).toHaveAttribute('aria-current', 'true')

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(chips[1]).toHaveAttribute('aria-current', 'true')
  })

  it('离场中键盘、chips 和切换入口都不再响应', () => {
    const { onLift, onBackToPortal } = setup()
    const chips = within(chipsNav()).getAllByRole('button')

    fireEvent.click(screen.getByRole('button', { name: enterLabel }))
    expect(onLift).toHaveBeenCalledOnce()
    expect(screen.getByRole('dialog', { name: dialogLabel })).toHaveClass('tgate--lifting')

    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '切换入口' }))
    fireEvent.click(chips[1])

    expect(onBackToPortal).not.toHaveBeenCalled()
    expect(chips[0]).toHaveAttribute('aria-current', 'true')
    expect(chips[1]).not.toHaveAttribute('aria-current')
    expect(onLift).toHaveBeenCalledOnce()
  })

  it('离场后提前卸载会取消 onDone 定时器', () => {
    const { onDone, unmount } = setup()

    fireEvent.click(screen.getByRole('button', { name: enterLabel }))
    unmount()
    act(() => {
      vi.advanceTimersByTime(LIFT_MS)
    })
    expect(onDone).not.toHaveBeenCalled()
  })
})
