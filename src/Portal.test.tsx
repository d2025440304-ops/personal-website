import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import Portal from './components/Portal'

/**
 * 四选一入口门扉的交互测试：
 * 四扇门按固定顺序排列、悬停换焦点、点门选方向、
 * 「直接进入」按当前焦点频道跳过、数字键 1–4 快捷选择。
 */

afterEach(cleanup)

const setup = (initialChannel = 'tech' as const) => {
  const onSelect = vi.fn()
  const onSkip = vi.fn()
  render(<Portal initialChannel={initialChannel} onSelect={onSelect} onSkip={onSkip} />)
  return { onSelect, onSkip }
}

const CARD_LABELS = ['生活', '学习', '技术', '感悟'] as const
type CardLabel = (typeof CARD_LABELS)[number]

const cards = () => [...document.querySelectorAll('.portal__card')]
const cardTitles = () => cards().map((c) => c.querySelector('.portal__card-title')?.textContent)

/** 四扇门是真按钮（role=button），名字取卡片标题，描述走 aria-describedby */
const card = (label: CardLabel) => screen.getByRole('button', { name: label })

const skipButton = () => screen.getByRole('button', { name: /^直接进入/ })

describe('Portal：渲染与焦点', () => {
  it('四扇门按 生活 / 学习 / 技术 / 感悟 排列，各自带描述与开场标签', () => {
    setup()
    expect(cardTitles()).toEqual(['生活', '学习', '技术', '感悟'])
    expect(screen.getByText(/暗室胶片曝光/)).toBeInTheDocument()
    expect(screen.getByText(/SHA-256 区块挖矿/)).toBeInTheDocument()
  })

  it('四扇门是按钮而不是列表项：读屏能听出可以按下去', () => {
    setup()
    for (const label of CARD_LABELS) {
      expect(card(label)).toHaveAttribute('type', 'button')
      expect(card(label)).not.toHaveAttribute('role')
    }
    // 除了四扇门与「直接进入」，不该再多出别的按钮
    expect(screen.getAllByRole('button')).toHaveLength(CARD_LABELS.length + 1)
  })

  it('每扇门的说明文字单独挂着，作为按钮的补充描述而不是名字的一部分', () => {
    setup()
    const descId = card('生活').getAttribute('aria-describedby')
    expect(descId).toBe('portal-desc-life')
    expect(document.getElementById(descId!)?.textContent).toContain('暗室胶片')
  })

  it('初始焦点来自 initialChannel：「直接进入」按钮文案跟随', () => {
    setup('tech')
    expect(skipButton()).toHaveTextContent('直接进入技术')
  })

  it('悬停（或键盘聚焦）某扇门即换焦点，跳过按钮文案跟随', () => {
    setup()
    fireEvent.mouseEnter(card('生活'))
    expect(skipButton()).toHaveTextContent('直接进入生活')
    fireEvent.focus(card('感悟'))
    expect(skipButton()).toHaveTextContent('直接进入感悟')
  })
})

describe('Portal：选择与跳过', () => {
  it('点某扇门 → onSelect(该频道)', () => {
    const { onSelect } = setup()
    fireEvent.click(card('学习'))
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('study')
  })

  it('点「直接进入」→ onSkip(当前焦点频道)', () => {
    const { onSkip } = setup()
    fireEvent.click(skipButton())
    expect(onSkip).toHaveBeenCalledExactlyOnceWith('tech')
  })

  it('焦点换过之后，跳过的也是新焦点', () => {
    const { onSkip } = setup()
    fireEvent.mouseEnter(card('生活'))
    fireEvent.click(skipButton())
    expect(onSkip).toHaveBeenCalledExactlyOnceWith('life')
  })
})

describe('Portal：数字键快捷选择', () => {
  it.each([
    ['1', 'life'],
    ['2', 'study'],
    ['3', 'tech'],
    ['4', 'thoughts'],
  ])('按 %s → onSelect(%s)', (key, channel) => {
    const { onSelect } = setup()
    fireEvent.keyDown(window, { key })
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(channel)
  })

  it('带修饰键的数字不触发（避免劫持浏览器快捷键）', () => {
    const { onSelect } = setup()
    fireEvent.keyDown(window, { key: '1', metaKey: true })
    fireEvent.keyDown(window, { key: '2', ctrlKey: true })
    fireEvent.keyDown(window, { key: '3', altKey: true })
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('非数字键不触发', () => {
    const { onSelect } = setup()
    fireEvent.keyDown(window, { key: 'a' })
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(onSelect).not.toHaveBeenCalled()
  })
})
