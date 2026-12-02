import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import ClaudeGuiDemo from './components/ClaudeGuiDemo'

afterEach(cleanup)

describe('ClaudeGuiDemo：会话 tabs 键盘交互', () => {
  it('方向键与 Home/End 移动焦点并切换关联面板', () => {
    render(<ClaudeGuiDemo />)
    const tabs = within(screen.getByRole('tablist', { name: '会话列表' })).getAllByRole('tab')
    const [first, second] = tabs

    expect(first).toHaveAttribute('aria-selected', 'true')
    expect(first).toHaveAttribute('tabindex', '0')
    expect(second).toHaveAttribute('tabindex', '-1')

    fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(second)
    expect(second).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', second.id)

    fireEvent.keyDown(second, { key: 'Home' })
    expect(document.activeElement).toBe(first)
    expect(first).toHaveAttribute('aria-selected', 'true')

    fireEvent.keyDown(first, { key: 'End' })
    expect(document.activeElement).toBe(second)
    expect(second).toHaveAttribute('aria-selected', 'true')
  })
})
