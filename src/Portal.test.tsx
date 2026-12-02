import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import Portal from './components/Portal'

/**
 * 四选一入口门扉的交互测试：
 * 四扇门按固定顺序排列、悬停换焦点、点门选方向、
 * 「直接进入」按当前焦点频道跳过、数字键 1–4 快捷选择。
 */

afterEach(cleanup)

const setup = (initialChannel: 'tech' | 'study' = 'tech') => {
  const onSelect = vi.fn()
  const onSkip = vi.fn()
  render(<Portal initialChannel={initialChannel} onSelect={onSelect} onSkip={onSkip} />)
  return { onSelect, onSkip }
}

const cardTitles = () =>
  screen
    .getAllByRole('listitem')
    .map((c) => c.querySelector('.portal__label')?.textContent)

/** 每行是 ul > li > button；交互目标是行内按钮 */
const card = (label: '生活' | '学习' | '技术' | '感悟') => {
  const idx = (['生活', '学习', '技术', '感悟'] as const).indexOf(label)
  const li = screen.getAllByRole('listitem')[idx]
  return li.querySelector('button') as HTMLElement
}

const skipButton = () => screen.getByRole('button', { name: /^直接进入/ })

describe('Portal：渲染与焦点', () => {
  it('四个频道按 生活 / 学习 / 技术 / 感悟 排列，各自带描述', () => {
    setup()
    expect(cardTitles()).toEqual(['生活', '学习', '技术', '感悟'])
    expect(screen.getByText(/胶片、街角和日常器物/)).toBeInTheDocument()
    expect(screen.getByText(/三个能点开试玩的仓库/)).toBeInTheDocument()
  })

  it('初始焦点来自 initialChannel：「直接进入」按钮文案跟随', () => {
    setup('tech')
    expect(skipButton()).toHaveTextContent('直接进入技术')
  })

  it('悬停（或键盘聚焦）某一行即换焦点，跳过按钮文案跟随', () => {
    setup()
    fireEvent.mouseEnter(card('生活'))
    expect(skipButton()).toHaveTextContent('直接进入生活')
    fireEvent.focus(card('感悟'))
    expect(skipButton()).toHaveTextContent('直接进入感悟')
  })
})

describe('Portal：选择与跳过', () => {
  it('点某一行 → onSelect(该频道)', () => {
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

  it('长按重复与输入法组合态的数字不触发', () => {
    const { onSelect } = setup()
    fireEvent.keyDown(window, { key: '1', repeat: true })
    fireEvent.keyDown(window, { key: '2', isComposing: true })
    expect(onSelect).not.toHaveBeenCalled()
  })
})

describe('Portal：焦点进出', () => {
  it('打开时焦点交给当前频道的行按钮', () => {
    setup('study')
    const studyRow = card('学习')
    expect(document.activeElement).toBe(studyRow)
  })

  it('关闭后焦点归还给唤出索引层的元素', () => {
    // 先渲染唤出者并聚焦，再挂载索引层——对应真实交互顺序
    const opener = render(<button type="button">唤出索引</button>).getByText(
      '唤出索引',
    )
    opener.focus()
    const portal = render(
      <Portal initialChannel="tech" onSelect={vi.fn()} onSkip={vi.fn()} onClose={vi.fn()} />,
    )
    portal.unmount()
    expect(document.activeElement).toBe(opener)
  })
})
