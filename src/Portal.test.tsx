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

const cardTitles = () =>
  screen.getAllByRole('listitem').map((c) => c.querySelector('.portal__card-title')?.textContent)

/** 门扉卡片结构：ul > li（listitem 语义）> button.portal__card（交互语义） */
const cards = () =>
  screen.getAllByRole('listitem').map((li) => li.querySelector<HTMLButtonElement>('button.portal__card')!)
const card = (label: '生活' | '学习' | '技术' | '感悟') =>
  cards()[(['生活', '学习', '技术', '感悟'] as const).indexOf(label)]

const skipButton = () => screen.getByRole('button', { name: /^直接进入/ })

describe('Portal：渲染与焦点', () => {
  it('门扉是语义列表：ul > li > button，按钮语义不被角色覆盖', () => {
    setup()
    const list = screen.getByRole('list')
    expect(list.tagName).toBe('UL')
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(4)
    for (const li of items) {
      const btn = li.querySelector('button.portal__card')
      expect(btn).not.toBeNull()
      expect(btn?.getAttribute('type')).toBe('button')
    }
  })

  it('卡片以按钮身份可被读屏命中（可访问名称含频道名）', () => {
    setup()
    expect(screen.getByRole('button', { name: /生活/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /感悟/ })).toBeInTheDocument()
  })

  it('四扇门按 生活 / 学习 / 技术 / 感悟 排列，各自带描述与开场标签', () => {
    setup()
    expect(cardTitles()).toEqual(['生活', '学习', '技术', '感悟'])
    expect(screen.getByText(/暗室胶片曝光/)).toBeInTheDocument()
    expect(screen.getByText(/SHA-256 区块挖矿/)).toBeInTheDocument()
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
