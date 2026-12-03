import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import QuickTranslateDemo from './components/QuickTranslateDemo'

/**
 * QuickTranslateDemo 的状态生命周期：
 * 端点进入 60 秒冷却后，冷却到期必须自动归位「待命」。
 * 曾经的缺陷：冷却到期后 status 仍是上一轮竞速写入的 'cooldown'，
 * 标签永久停在「冷却跳过」，演示与项目文案宣称的「60 秒后自动回到队列」自相矛盾。
 */

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const firstBrokenToggle = () => screen.getAllByRole('button', { name: '模拟故障' })[0]

describe('QuickTranslateDemo：冷却到期归位', () => {
  it('冷却中的端点显示倒计时，60 秒到期后自动归位「待命」', () => {
    render(<QuickTranslateDemo />)

    // 设故障即带 60 秒冷却，恢复队列按钮出现
    fireEvent.click(firstBrokenToggle())
    expect(screen.getByRole('button', { name: '恢复队列' })).toBeInTheDocument()
    expect(screen.getAllByText(/冷却 \d+s/).length).toBeGreaterThanOrEqual(1)

    // 跑完一轮竞速（失败/胜者延迟均 <400ms），故障端点仍处冷却态
    fireEvent.click(screen.getByRole('button', { name: '立即翻译' }))
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getAllByText(/冷却 \d+s/).length).toBeGreaterThanOrEqual(1)

    // 冷却到期（60s）+ 500ms tick：标签必须从「冷却 Ns」变回「待命」，
    // 而不是永远停在「冷却跳过」
    act(() => vi.advanceTimersByTime(61_000))
    expect(screen.queryAllByText(/冷却 \d+s|冷却跳过/)).toHaveLength(0)
    expect(screen.getAllByText('待命').length).toBeGreaterThanOrEqual(1)
    // 端点仍带故障标记，恢复队列按钮继续可用；恢复后即可重新参战
    fireEvent.click(screen.getByRole('button', { name: '恢复队列' }))
    fireEvent.click(screen.getByRole('button', { name: '立即翻译' }))
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.queryAllByText(/冷却 \d+s/)).toHaveLength(0)
    expect(screen.getByText(/ms 胜出/)).toBeInTheDocument()
  })

  it('冷却未到期时不会提前归位', () => {
    render(<QuickTranslateDemo />)
    fireEvent.click(firstBrokenToggle())
    act(() => vi.advanceTimersByTime(30_000))
    expect(screen.getAllByText(/冷却 \d+s/).length).toBeGreaterThanOrEqual(1)
    expect(screen.queryAllByText('待命')).toHaveLength(3)
  })
})
