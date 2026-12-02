import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import Projects from './components/Projects'

/**
 * 项目板块的可交互部分：截图 lightbox（焦点管理 + Esc + 锁滚动）
 * 和「试玩」切换（demo 组件按需挂载）。展台本身的数据渲染也顺带断言。
 */

afterEach(cleanup)

const openLightbox = (name: string) =>
  screen.getByRole('button', { name: `放大查看 ${name} 截图` })

const renderWithSite = () => render(<div className="site"><Projects /></div>)

describe('Projects：三个展台', () => {
  it('渲染三个项目：标题、技术栈与 GitHub 链接', () => {
    render(<Projects />)

    // 标题里下划线后插了零宽空格，直接按 DOM 文本断言最稳
    const names = [...document.querySelectorAll('.stage__name')].map((el) => el.textContent)
    expect(names).toHaveLength(3)
    expect(names[0]).toContain('QuickTranslate')
    expect(names[1]).toContain('Claude Code GUI')
    expect(names[2]).toContain('DataStructure')
    expect(names[2]).toContain('Employment')
    const links = screen.getAllByRole('link', { name: '在 GitHub 查看源码' })
    expect(links).toHaveLength(3)
    expect(links[0]).toHaveAttribute('href', 'https://github.com/d2025440304-ops/QuickTrans_macOS')
    expect(links[1]).toHaveAttribute('href', 'https://github.com/d2025440304-ops/Claude-code-GUI')
    expect(links[2]).toHaveAttribute('href', 'https://github.com/d2025440304-ops/DataStructure_Employment')

    // 技术栈胶囊
    expect(screen.getByText('Swift、macOS、Swift Testing')).toBeInTheDocument()
    expect(screen.getByText('C、CMake')).toBeInTheDocument()
  })

  it('序号按 01/03 递进', () => {
    render(<Projects />)
    const indexes = [...document.querySelectorAll('.stage__index')].map((el) => el.textContent)
    expect(indexes).toEqual(['01 / 03', '02 / 03', '03 / 03'])
  })

  it('无截图的项目用代码面板代替：有快排演示，没有放大按钮也没有试玩', () => {
    render(<Projects />)
    expect(document.querySelector('.code')).not.toBeNull()
    expect(screen.queryByRole('button', { name: '放大查看 DataStructure_Employment 截图' })).toBeNull()
    // 试玩按钮只有两个带截图的展台才有
    expect(screen.queryAllByRole('button', { name: /试玩/ })).toHaveLength(2)
  })
})

describe('Projects：lightbox 大图检视', () => {
  it('打开放大图：锁滚动、聚焦关闭按钮、展示图与说明', () => {
    const { container } = renderWithSite()
    const trigger = openLightbox('QuickTranslate')
    fireEvent.click(trigger)

    const dialog = screen.getByRole('dialog', { name: 'QuickTranslate 原图预览' })
    expect(dialog).toBeInTheDocument()
    // 打开期间锁住页面滚动
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(container.querySelector('.site')).toHaveProperty('inert', true)
    // 焦点交给关闭按钮，键盘用户直接 Esc 即可
    const close = screen.getByRole('button', { name: '关闭' })
    expect(document.activeElement).toBe(close)

    const img = dialog.querySelector('.lightbox__img') as HTMLImageElement
    expect(img.getAttribute('src')).toContain('quicktranslate')
    expect(img).toHaveAttribute('alt', expect.stringContaining('翻译面板'))
    expect(dialog.querySelector('.lightbox__name')?.textContent).toBe('QuickTranslate')
  })

  it('Tab 与 Shift+Tab 都被限制在大图弹窗内', () => {
    renderWithSite()
    fireEvent.click(openLightbox('QuickTranslate'))
    const close = screen.getByRole('button', { name: '关闭' })

    fireEvent.keyDown(close, { key: 'Tab' })
    expect(document.activeElement).toBe(close)
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(close)
  })

  it('Esc 关闭：解锁滚动、焦点归还触发按钮', () => {
    const { container } = renderWithSite()
    const trigger = openLightbox('QuickTranslate')
    fireEvent.click(trigger)
    expect(document.documentElement.style.overflow).toBe('hidden')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.documentElement.style.overflow).toBe('')
    expect(container.querySelector('.site')).toHaveProperty('inert', false)
    // 焦点归还给放大按钮，Tab 顺序不断链
    expect(document.activeElement).toBe(trigger)
  })

  it('点遮罩关闭，点图片本身不关闭', () => {
    render(<Projects />)
    fireEvent.click(openLightbox('Claude Code GUI'))
    const dialog = screen.getByRole('dialog')

    fireEvent.click(dialog.querySelector('.lightbox__figure')!) // 图片区域
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(dialog) // 遮罩
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('关闭按钮关闭', () => {
    render(<Projects />)
    fireEvent.click(openLightbox('QuickTranslate'))
    fireEvent.click(screen.getByRole('button', { name: '关闭' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('Projects：试玩切换', () => {
  it('QuickTranslate：切到 demo 挂载互动演示，切回恢复截图', async () => {
    render(<Projects />)
    const toggle = screen.getByRole('button', { name: '试玩四路竞速' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(toggle)
    await waitFor(() => expect(document.querySelector('.demo--qt')).not.toBeNull())
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(toggle.textContent).toBe('返回截图')
    expect(document.querySelector('.stage--demo')).not.toBeNull()
    // 截图按钮隐藏（hidden 容器，RTL 角色查询搜不到，用 DOM 断言）
    const trigger = document.querySelector('[aria-label="放大查看 QuickTranslate 截图"]')
    expect(trigger?.closest('div')).toHaveAttribute('hidden')

    // 切回：demo 面板只隐藏不卸载（mountedDemo 保持，换 hidden 包裹层）
    fireEvent.click(toggle)
    await waitFor(() => expect(toggle.textContent).toBe('试玩四路竞速'))
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    // .demo--qt 自己就是 div，要断言的是它的包裹层
    expect(document.querySelector('.demo--qt')?.parentElement).toHaveAttribute('hidden')
    expect(trigger?.closest('div')).not.toHaveAttribute('hidden')
  })

  it('Claude Code GUI：demo 换成断点续写演示', async () => {
    render(<Projects />)
    fireEvent.click(screen.getByRole('button', { name: '试玩断点续写' }))
    await waitFor(() => expect(document.querySelector('.demo--cc')).not.toBeNull())
    expect(document.querySelector('.demo--qt')).toBeNull()
  })

  it('两个展台的 demo 开关互不干扰', async () => {
    render(<Projects />)
    const qt = screen.getByRole('button', { name: '试玩四路竞速' })
    const cc = screen.getByRole('button', { name: '试玩断点续写' })

    fireEvent.click(qt)
    fireEvent.click(cc)
    await waitFor(() => {
      expect(document.querySelector('.demo--qt')).not.toBeNull()
      expect(document.querySelector('.demo--cc')).not.toBeNull()
    })
    expect(qt).toHaveAttribute('aria-pressed', 'true')
    expect(cc).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(qt)
    await waitFor(() =>
      expect(document.querySelector('.demo--qt')?.parentElement).toHaveAttribute('hidden'),
    )
    // 另一个不受影响
    expect(document.querySelector('.demo--cc')?.parentElement).not.toHaveAttribute('hidden')
    expect(cc).toHaveAttribute('aria-pressed', 'true')
  })
})
