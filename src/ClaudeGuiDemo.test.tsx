import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import ClaudeGuiDemo from './components/ClaudeGuiDemo'

/**
 * 流式持久化演示的机制测试（还原 Claude Code GUI 的核心逻辑）：
 *   - 流式输出期间每 ~320ms 节流落盘一次（SQLite checkpoint 递增）
 *   - 中途崩溃只丢内存尾巴，回退到最后一次落盘位置
 *   - 从 SQLite 恢复续写，直到完整
 * 组件的节流用 performance.now 计时，mock 成跟随假时钟的 Date.now
 * （假时钟连 Date 一起接管），整个时间线完全确定。
 */

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
  vi.spyOn(performance, 'now').mockImplementation(() => Date.now())
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  cleanup()
})

const sqliteText = () => document.querySelector('.cc__sqlite')?.textContent ?? ''
const replyText = () => document.querySelector('.cc__text')?.textContent ?? ''
const diffLineCount = () => document.querySelectorAll('.cc__diff-line').length

describe('ClaudeGuiDemo：流式与落盘', () => {
  it('初始态：第一会话已完整，SQLite 字数与 checkpoint 就位', () => {
    render(<ClaudeGuiDemo />)
    expect(replyText()).toContain('midstate') // 完整回复
    expect(sqliteText()).toMatch(/\d+\/\d+ 字 +#4/)
    expect(diffLineCount()).toBe(7) // 完整 diff
    // 会话切换是按钮组（不是 tab）：当前会话用 aria-pressed 标出
    const chips = within(screen.getByRole('group', { name: '会话列表' })).getAllByRole('button')
    expect(chips.map((c) => c.textContent)).toEqual(['dbexy.me', 'QuickTrans_macOS'])
    expect(chips[0]).toHaveAttribute('aria-pressed', 'true')
    expect(chips[1]).toHaveAttribute('aria-pressed', 'false')
  })

  it('「发送流式任务」：逐步输出，节流落盘，checkpoint 递增', () => {
    render(<ClaudeGuiDemo />)
    fireEvent.click(screen.getByRole('button', { name: '发送流式任务' }))

    // 第一个流片（45ms 一拍，每拍 +3 字）
    act(() => {
      vi.advanceTimersByTime(45)
    })
    expect(replyText()).toHaveLength(3)
    // 还没到 320ms 节流点：SQLite 仍是 0
    expect(sqliteText()).toMatch(/^SQLite 0\//)

    // 过了 320ms：第一次落盘
    act(() => {
      vi.advanceTimersByTime(320)
    })
    expect(sqliteText()).toMatch(/^SQLite \d+/)
    expect(sqliteText()).toMatch(/#1/)

    // 一路播完：checkpoint 递增到完整
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(replyText()).toContain('60fps')
    const total = Number(sqliteText().match(/\/(\d+) 字/)![1])
    expect(sqliteText()).toContain(`${total}/${total} 字`)
  })

  it('diff 行数随进度展开，完成后全量', () => {
    render(<ClaudeGuiDemo />)
    fireEvent.click(screen.getByRole('button', { name: '发送流式任务' }))
    act(() => {
      vi.advanceTimersByTime(45)
    })
    const early = diffLineCount()
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(early).toBeLessThan(diffLineCount())
    expect(diffLineCount()).toBe(7)
  })
})

describe('ClaudeGuiDemo：崩溃与恢复', () => {
  it('流式中途崩溃：回退到最后一次落盘位置，续写后完整', () => {
    render(<ClaudeGuiDemo />)
    fireEvent.click(screen.getByRole('button', { name: '发送流式任务' }))

    // 播过第一次落盘（320ms 节流点在 360ms 那一拍触发），再走一拍让内存领先落盘
    act(() => {
      vi.advanceTimersByTime(440)
    })
    const savedLen = Number(sqliteText().match(/SQLite (\d+)\//)![1])
    expect(savedLen).toBeGreaterThan(0)
    expect(replyText().length).toBeGreaterThan(savedLen) // 内存比落盘多一截

    // 崩溃
    fireEvent.click(screen.getByRole('button', { name: '模拟中途崩溃' }))
    expect(replyText().length).toBe(savedLen) // 内存尾巴丢弃，回退到 SQLite checkpoint
    expect(
      screen.getByText(`进程已中断，内存未落盘部分已丢弃；SQLite 保留到第 ${savedLen} 字，可随时续写。`),
    ).toBeInTheDocument()

    // 从 SQLite 恢复续写 → 完整
    fireEvent.click(screen.getByRole('button', { name: '从 SQLite 恢复续写' }))
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(replyText()).toContain('60fps')
  })

  it('崩溃恢复后 checkpoint 继续递增，不重置', () => {
    render(<ClaudeGuiDemo />)
    fireEvent.click(screen.getByRole('button', { name: '发送流式任务' }))
    act(() => {
      vi.advanceTimersByTime(400)
    })
    const before = Number(sqliteText().match(/#(\d+)/)![1])
    fireEvent.click(screen.getByRole('button', { name: '模拟中途崩溃' }))
    fireEvent.click(screen.getByRole('button', { name: '从 SQLite 恢复续写' }))
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    const after = Number(sqliteText().match(/#(\d+)/)![1])
    expect(after).toBeGreaterThan(before)
  })

  it('切换会话：回到该会话开头重新流式', () => {
    render(<ClaudeGuiDemo />)
    fireEvent.click(screen.getByRole('button', { name: 'QuickTrans_macOS' }))
    // 新会话从 0 开始落盘，流式输出从空开始
    expect(replyText()).toHaveLength(0)
    expect(sqliteText()).toMatch(/^SQLite 0\//)

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(replyText()).toContain('重新加入竞速队列')
    expect(diffLineCount()).toBe(5) // 第二个会话的完整 diff
  })

  it('非流式状态下没有崩溃按钮（防误触）', () => {
    render(<ClaudeGuiDemo />)
    expect(screen.queryByRole('button', { name: '模拟中途崩溃' })).toBeNull()
  })
})

describe('ClaudeGuiDemo：读屏播报', () => {
  /**
   * 流式正文每 45ms 变一次：挂 aria-live 会把读屏刷爆。
   * 正文是纯文本，阶段变化（开始 / 完成 / 崩溃 / 已恢复）由视觉隐藏的 role=status 播报。
   */
  it('流式正文不是 live region，阶段交给 role=status', () => {
    render(<ClaudeGuiDemo />)

    const bubble = document.querySelector('.cc__msg--assistant')
    expect(bubble).not.toHaveAttribute('aria-live')
    expect(bubble?.querySelector('[aria-live]')).toBeNull()
    // 进页面时还没跑过任务：状态区是空的，不会一上来就念「已完成」
    expect(screen.getByRole('status')).toBeEmptyDOMElement()

    fireEvent.click(screen.getByRole('button', { name: '发送流式任务' }))
    expect(screen.getByRole('status')).toHaveTextContent(/^开始流式输出，共 \d+ 字$/)

    // 播报不跟着每一帧的正文走
    act(() => {
      vi.advanceTimersByTime(45)
    })
    expect(screen.getByRole('status')).toHaveTextContent(/^开始流式输出，共 \d+ 字$/)

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.getByRole('status')).toHaveTextContent(/^流式输出完成，\d+ 字已全部落盘$/)
  })

  it('崩溃与恢复：状态区分别播报中断与续写', () => {
    render(<ClaudeGuiDemo />)
    fireEvent.click(screen.getByRole('button', { name: '发送流式任务' }))
    act(() => {
      vi.advanceTimersByTime(440)
    })

    fireEvent.click(screen.getByRole('button', { name: '模拟中途崩溃' }))
    expect(screen.getByRole('status')).toHaveTextContent(/^进程已中断，SQLite 保留到第 \d+ 字$/)

    fireEvent.click(screen.getByRole('button', { name: '从 SQLite 恢复续写' }))
    expect(screen.getByRole('status')).toHaveTextContent(/^已从 SQLite 第 \d+ 字恢复续写$/)
  })
})
