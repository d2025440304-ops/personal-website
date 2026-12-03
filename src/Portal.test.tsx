import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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

const rows = () => [...document.querySelectorAll('.portal__row')]
const cardTitles = () => rows().map((c) => c.querySelector('.portal__label')?.textContent)

/** 查行限定在列表容器内：门扉里还有「直接进入生活」这种按频道名命名的按钮 */
const list = () => document.querySelector('.portal__list') as HTMLElement

/** 四行是真按钮（role=button），名字由行内可见文字自己给（Label in Name） */
const card = (label: CardLabel) => {
  const hit = within(list())
    .getAllByRole('button')
    .find((b) => b.querySelector('.portal__label')?.textContent === label)
  if (!hit) throw new Error(`找不到「${label}」这一行`)
  return hit
}

const skipButton = () => screen.getByRole('button', { name: /^直接进入/ })

describe('Portal：渲染与焦点', () => {
  it('四个频道按 生活 / 学习 / 技术 / 感悟 排列，各自带描述', () => {
    setup()
    expect(cardTitles()).toEqual(['生活', '学习', '技术', '感悟'])
    expect(screen.getByText(/胶片、街角和日常器物/)).toBeInTheDocument()
    expect(screen.getByText(/三个能点开试玩的仓库/)).toBeInTheDocument()
  })

  it('四行是按钮而不是列表项：读屏能听出可以按下去', () => {
    setup()
    for (const label of CARD_LABELS) {
      expect(card(label)).toHaveAttribute('type', 'button')
      expect(card(label)).not.toHaveAttribute('role')
    }
    // 四行都在，且都以按钮身份出现在可交互元素里
    expect(within(list()).getAllByRole('button')).toHaveLength(CARD_LABELS.length)
  })

  it('对话框打开即聚焦初始频道行（键盘用户不必从 body 开始摸索）', () => {
    setup('tech')
    expect(card('技术')).toHaveFocus()
  })

  it('可访问名字包含可见标签（WCAG 2.5.3 Label in Name）', () => {
    setup()
    // 行内可见文字是「01 / 生活 / 一句描述」，名字必须把这些都包含进去，不能缩写
    expect(card('生活')).toHaveAccessibleName(/生活/)
    expect(card('生活')).toHaveAccessibleName(/胶片/)
    expect(card('技术')).toHaveAccessibleName(/三个能点开试玩/)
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

describe('Portal：焦点圈', () => {
  const closeButton = () => screen.getByRole('button', { name: '关闭' })

  it('Tab 在最后一行之后回到对话框第一个控件', () => {
    setup()
    skipButton().focus()
    fireEvent.keyDown(window, { key: 'Tab' })
    expect(closeButton()).toHaveFocus()
  })

  it('Shift+Tab 在第一个控件上反向绕到最后一行', () => {
    setup()
    closeButton().focus()
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true })
    expect(skipButton()).toHaveFocus()
  })

  it('中间位置的 Tab 不劫持：交给浏览器按正常顺序走', () => {
    const { onSelect } = setup()
    card('学习').focus()
    const event = fireEvent.keyDown(window, { key: 'Tab' })
    expect(event).toBe(true) // 没有 preventDefault
    expect(card('学习')).toHaveFocus()
    expect(onSelect).not.toHaveBeenCalled()
  })
})

describe('Portal：数字键快捷选择', () => {  it.each([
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
