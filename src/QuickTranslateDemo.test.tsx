import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import QuickTranslateDemo from './components/QuickTranslateDemo'

/**
 * QuickTranslate 四路竞速演示的状态机测试：
 *   - 四个非故障端点并发竞速：一个胜出、其余取消、译文产出
 *   - 故障端点进入 60s 冷却
 *   - 回归：冷却到期后 UI 必须回落到「待命」，
 *     而不是永远停在「冷却跳过」（status 字段不会自己翻回来的历史 bug）
 */

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('QuickTranslateDemo：四路竞速', () => {
  it('竞速只有一个胜者，其余取消，译文与胜者耗时产出', async () => {
    render(<QuickTranslateDemo />)

    fireEvent.click(screen.getByRole('button', { name: '立即翻译' }))
    // 竞速延迟 95–355ms：推进 1s 保证全部定时器落定
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })

    // 恰好一个端点胜出（标注 ms），其余被取消
    expect(screen.getAllByText(/ms 胜出/)).toHaveLength(1)
    expect(screen.getAllByText('已取消')).toHaveLength(3)
    // 译文产出（默认例句命中本地词条）
    expect(screen.getByText('快速翻译')).toBeInTheDocument()
    // 输出区标注胜者与耗时
    expect(screen.getByText(/\d+ ms$/)).toBeInTheDocument()
  })

  it('故障端点进入 60s 冷却，倒计时可见', () => {
    render(<QuickTranslateDemo />)

    fireEvent.click(screen.getAllByRole('button', { name: '模拟故障' })[0])
    expect(screen.getByText(/冷却 \d+s/)).toBeInTheDocument()
    // 恢复队列按钮在场
    expect(screen.getByRole('button', { name: '恢复队列' })).toBeInTheDocument()
  })

  it('冷却到期后回落到「待命」，不再停在「冷却跳过」', async () => {
    render(<QuickTranslateDemo />)

    fireEvent.click(screen.getAllByRole('button', { name: '模拟故障' })[0])
    expect(screen.getByText(/冷却 \d+s/)).toBeInTheDocument()

    // 快进 61s：冷却到期，且 500ms 倒计时刷新间隔至少触发一次
    await act(async () => {
      vi.advanceTimersByTime(61_000)
    })

    expect(screen.queryByText(/冷却 \d+s/)).toBeNull()
    expect(screen.queryByText('冷却跳过')).toBeNull()
    // 四个端点全部回到「待命」（故障标记仍在按钮上，等下次竞速再触发失败）
    expect(screen.getAllByText('待命')).toHaveLength(4)
  })
})
