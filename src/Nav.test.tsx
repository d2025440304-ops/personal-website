import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import Nav from './components/Nav'

/**
 * 顶部导航（频道版）的行为：
 *   - 中间四个频道互切按钮（传了 onChannelChange 才出现），点按钮回调切频道
 *   - 右侧是当前频道的章节锚点，按滚动位置点亮
 *   - 门扉按钮回到四选一入口
 * jsdom 没有真实布局，用可控的 scrollY / getBoundingClientRect 模拟滚动。
 */

function stubScrollY(value: number) {
  Object.defineProperty(window, 'scrollY', { value, configurable: true, writable: true })
}

function stubScrollHeight(value: number) {
  Object.defineProperty(document.documentElement, 'scrollHeight', { value, configurable: true })
}

/** 造一个章节占位元素，rect.top 可控（jsdom 的 getBoundingClientRect 恒为 0） */
function stubSection(id: string, top: number) {
  const el = document.createElement('section')
  el.id = id
  el.getBoundingClientRect = (() => ({ top, height: 100, left: 0, right: 0, bottom: top + 100, width: 100, x: 0, y: top, toJSON: () => ({}) })) as unknown as typeof el.getBoundingClientRect
  document.body.appendChild(el)
  return el
}

const clearSections = () => {
  for (const id of ['projects', 'about', 'contact', 'moments', 'rhythm', 'tracks', 'notes']) {
    document.getElementById(id)?.remove()
  }
}

const navEl = () => document.querySelector('.nav')
const activeLink = () => document.querySelector('.nav__link--active')

// 没开 vitest globals 时 RTL 不会自动注册 afterEach，手动清理
afterEach(cleanup)

describe('Nav：频道与章节结构', () => {
  it('渲染四个频道按钮，默认技术频道选中', () => {
    render(<Nav onChannelChange={vi.fn()} />)
    const group = screen.getByRole('group', { name: '切换频道' })
    const buttons = within(group).getAllByRole('button')
    expect(buttons.map((button) => button.textContent)).toEqual(['生活', '学习', '技术', '感悟'])
    expect(screen.getByRole('button', { name: '技术' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '生活' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('技术频道的章节锚点：项目 / 关于 / 联系', () => {
    render(<Nav />)
    expect(screen.getByRole('link', { name: '项目' })).toHaveAttribute('href', '#projects')
    expect(screen.getByRole('link', { name: '关于' })).toHaveAttribute('href', '#about')
    expect(screen.getByRole('link', { name: '联系' })).toHaveAttribute('href', '#contact')
  })

  it('生活频道的章节锚点跟着换：切片 / 日常 / 联系', () => {
    render(<Nav channel="life" />)
    expect(screen.getByRole('link', { name: '切片' })).toHaveAttribute('href', '#moments')
    expect(screen.getByRole('link', { name: '日常' })).toHaveAttribute('href', '#rhythm')
    expect(screen.queryByRole('link', { name: '项目' })).toBeNull()
  })

  it('点频道按钮回调 onChannelChange', () => {
    const onChannelChange = vi.fn()
    render(<Nav onChannelChange={onChannelChange} />)
    fireEvent.click(screen.getByRole('button', { name: '感悟' }))
    expect(onChannelChange).toHaveBeenCalledWith('thoughts')
    expect(onChannelChange).toHaveBeenCalledTimes(1)
  })

  it('没传 onChannelChange 时不渲染频道切换组', () => {
    render(<Nav />)
    expect(screen.queryByRole('group', { name: '切换频道' })).toBeNull()
  })

  it('传了 onOpenPortal 时渲染门扉按钮并回调', () => {
    const onOpenPortal = vi.fn()
    render(<Nav onOpenPortal={onOpenPortal} />)
    fireEvent.click(screen.getByRole('button', { name: '门扉' }))
    expect(onOpenPortal).toHaveBeenCalledOnce()
  })

  it('移动目录按钮可展开当前频道的章节链接', () => {
    render(<Nav channel="life" onChannelChange={vi.fn()} />)
    const toggle = screen.getByRole('button', { name: '目录' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const mobileLinks = within(document.querySelector('.nav__mobile-links') as HTMLElement)
    expect(mobileLinks.getByRole('link', { name: '切片' })).toHaveAttribute('href', '#moments')
    expect(mobileLinks.getByRole('link', { name: '日常' })).toHaveAttribute('href', '#rhythm')
  })
})

describe('Nav：滚动侦测', () => {
  beforeEach(() => {
    stubScrollY(0)
    stubScrollHeight(5000)
    // 技术频道的三个章节：只有 projects 进了视口
    stubSection('projects', 0)
    stubSection('about', 400)
    stubSection('contact', 400)
  })

  afterEach(() => {
    cleanup()
    clearSections()
    stubScrollY(0)
    Reflect.deleteProperty(document.documentElement, 'scrollHeight')
  })

  it('顶部停留：透明、不点亮任何章节', () => {
    render(<Nav />)
    expect(navEl()).not.toHaveClass('nav--scrolled')
    expect(activeLink()).toBeNull()
  })

  it('滚到项目区（scrollY=500）：磨砂底出现，点亮「项目」', async () => {
    stubScrollY(500)
    render(<Nav />)
    fireEvent.scroll(window)
    await waitFor(() => expect(navEl()).toHaveClass('nav--scrolled'))
    expect(activeLink()?.textContent).toBe('项目')
    expect(screen.getByRole('link', { name: '项目' })).toHaveAttribute('aria-current', 'location')
  })

  it('浅滚动（scrollY=20）：不出磨砂底、不点亮章节', async () => {
    stubScrollY(20)
    render(<Nav />)
    fireEvent.scroll(window)
    await waitFor(() => expect(navEl()).not.toHaveClass('nav--scrolled'))
    expect(activeLink()).toBeNull()
  })

  it('触底：直接点亮最后一个章节「联系」', async () => {
    stubScrollY(5000 - window.innerHeight - 10)
    render(<Nav />)
    fireEvent.scroll(window)
    await waitFor(() => expect(activeLink()?.textContent).toBe('联系'))
  })

  it('频道切换后按新章节集侦测（学习频道：主线 / 笔记）', async () => {
    clearSections()
    stubSection('tracks', 0)
    stubSection('notes', 400)
    stubSection('contact', 400)
    stubScrollY(300)
    const { rerender } = render(<Nav channel="study" />)
    fireEvent.scroll(window)
    await waitFor(() => expect(activeLink()?.textContent).toBe('主线'))

    // 切回技术频道：侦测目标换成技术的章节集
    clearSections()
    stubSection('projects', 0)
    stubSection('about', 400)
    stubSection('contact', 400)
    rerender(<Nav channel="tech" />)
    fireEvent.scroll(window)
    await waitFor(() => expect(activeLink()?.textContent).toBe('项目'))
  })
})
