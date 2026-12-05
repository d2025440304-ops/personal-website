import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import Hero from './components/Hero'
import About from './components/About'

/**
 * 技术频道静态章节的渲染断言：首屏文案与入口、关于板块的里程碑与标签。
 * 文案随迭代会调整，断言锚定结构（两行标题、三个里程碑、三组事实）与关键字段。
 */

afterEach(cleanup)

describe('Hero：技术频道首屏', () => {
  it('两行标题逐行渲染', () => {
    render(<Hero />)
    const lines = [...document.querySelectorAll('.hero__line')].map((el) => el.textContent)
    expect(lines).toHaveLength(2)
    expect(lines[0]).toBe('楼顶的天空很宽，')
    expect(lines[1]).toBe('楼下的代码很长。')
  })

  it('副标题自我介绍 + 两个入口按钮', () => {
    render(<Hero />)
    expect(document.querySelector('.hero__lede')?.textContent).toContain('大一，后端方向')
    expect(screen.getByRole('link', { name: '看项目' })).toHaveAttribute('href', '#projects')
    expect(screen.getByRole('link', { name: '联系我' })).toHaveAttribute('href', '#contact')
  })

  it('头像是可访问的本人登录入口，Esc 与外部点击可关闭', () => {
    render(<Hero />)
    const trigger = screen.getByRole('button', { name: '打开本人登录入口' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('link', { name: '本人登录' })).toHaveAttribute('href', '/?admin=1')

    const loginLink = screen.getByRole('link', { name: '本人登录' })
    loginLink.focus()
    fireEvent.keyDown(loginLink, { key: 'Escape' })
    expect(screen.queryByRole('link', { name: '本人登录' })).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()

    fireEvent.click(trigger)
    expect(screen.getByRole('link', { name: '本人登录' })).toBeInTheDocument()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('link', { name: '本人登录' })).not.toBeInTheDocument()
  })

  it('是 #top 锚点，含屋顶切片与压暗装饰层', () => {
    render(<Hero />)
    expect(document.getElementById('top')).not.toBeNull()
    // 屋顶照片拆成 5 条错位竖切片入场，压暗层保证文字可读
    expect(document.querySelectorAll('.hero__slice')).toHaveLength(5)
    expect(document.querySelector('.hero__scrim')).not.toBeNull()
  })
})

describe('About：关于板块', () => {
  it('三个里程碑（01 起步 / 02 工具 / 03 当下）', () => {
    render(<About />)
    const steps = [...document.querySelectorAll('.about__step')]
    expect(steps).toHaveLength(3)
    expect(screen.getByText('起步')).toBeInTheDocument()
    expect(screen.getByText('工具')).toBeInTheDocument()
    expect(screen.getByText('当下')).toBeInTheDocument()
    for (const num of ['01', '02', '03']) {
      expect(screen.getByText(num)).toBeInTheDocument()
    }
  })

  it('三组事实：写过的语言 / 常用技术栈 / 正在学，标签齐全', () => {
    render(<About />)
    for (const term of ['写过的语言', '常用技术栈', '正在学']) {
      expect(screen.getByText(term)).toBeInTheDocument()
    }
    // 语言标签逐个在
    for (const tag of ['C', 'C++', 'Swift', 'TypeScript']) {
      expect(screen.getByText(tag)).toBeInTheDocument()
    }
    expect(screen.getByText('SQLite')).toBeInTheDocument()
  })

  it('是 #about 锚点章节', () => {
    render(<About />)
    expect(document.getElementById('about')).not.toBeNull()
  })
})
