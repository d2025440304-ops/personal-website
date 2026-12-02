import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import About from './components/About'
import CodePanel from './components/CodePanel'
import Contact from './components/Contact'
import LifeView from './components/LifeView'
import Nav from './components/Nav'
import Portal from './components/Portal'
import Projects from './components/Projects'
import StudyView from './components/StudyView'
import ThoughtsView from './components/ThoughtsView'

const CSS_PATHS = [
  './index.css',
  './components/Portal.css',
  './components/Nav.css',
  './components/Hero.css',
  './components/Projects.css',
  './components/About.css',
  './components/Contact.css',
  './components/ChannelViews.css',
  './components/Gate.css',
  './components/ThemeGate.css',
]
const CSS_TEXT = CSS_PATHS.map((path) => readFileSync(new URL(path, import.meta.url), 'utf8')).join('\n')

beforeEach(() => {
  const style = document.createElement('style')
  style.id = 'responsive-a11y-test-styles'
  style.textContent = CSS_TEXT
  document.head.append(style)
})

afterEach(() => {
  cleanup()
  document.getElementById('responsive-a11y-test-styles')?.remove()
})

const minHeight = (element: Element) => {
  if (!(element instanceof window.Element)) {
    throw new Error(`Expected an element for the touch-target check, received ${String(element)}`)
  }
  return Number.parseFloat(window.getComputedStyle(element).minHeight)
}

describe('响应式与无障碍结构', () => {
  it('导航、门扉与主要操作满足 44px 触控高度', () => {
    render(
      <>
        <Nav onChannelChange={() => {}} onOpenPortal={() => {}} />
        <Portal initialChannel="tech" onSelect={() => {}} onSkip={() => {}} />
      </>,
    )

    for (const element of [
      screen.getByRole('link', { name: 'Dai 回到顶部' }),
      ...screen.getAllByRole('tab'),
      screen.getByRole('button', { name: '换个门' }),
      screen.getByRole('button', { name: /^直接进入/ }),
      ...document.querySelectorAll('.portal__grid > li button'),
    ]) {
      expect(minHeight(element)).toBeGreaterThanOrEqual(44)
    }
  })

  it('筛选项、折叠行、试玩、Lightbox、Contact 与 CodePanel 控件满足 44px', () => {
    const checks: Array<() => Element[]> = [
      () => {
        render(<LifeView />)
        return [screen.getByRole('button', { name: '全部' })]
      },
      () => {
        cleanup()
        render(<StudyView />)
        return [document.querySelector('.space__filter')!, document.querySelector('.note__trigger')!]
      },
      () => {
        cleanup()
        render(<ThoughtsView />)
        return [document.querySelector('.essay__trigger')!]
      },
      () => {
        cleanup()
        render(<Projects />)
        fireEvent.click(screen.getByRole('button', { name: '放大查看 QuickTranslate 截图' }))
        return [
          screen.getAllByRole('button', { name: /试玩/ })[0],
          screen.getByRole('button', { name: '关闭' }),
        ]
      },
      () => {
        cleanup()
        render(<CodePanel />)
        return [...document.querySelectorAll('.code__btn'), document.querySelector('.code__fold-btn')!]
      },
      () => {
        cleanup()
        render(<Contact receipt={null} onReplay={() => {}} />)
        return [...document.querySelectorAll('.contact__actions a, .contact__actions button')]
      },
    ]

    for (const check of checks) {
      for (const element of check()) expect(minHeight(element)).toBeGreaterThanOrEqual(44)
    }
  })

  it('长项目名与邮箱可断行，样式中没有 100vw 负外边距出血技巧', () => {
    render(
      <>
        <Projects />
        <Contact receipt={null} onReplay={() => {}} />
      </>,
    )
    expect(getComputedStyle(document.querySelector('.stage__name')!).overflowWrap).toBe('anywhere')
    expect(getComputedStyle(document.querySelector('.contact__email')!).overflowWrap).toBe('anywhere')

    expect(CSS_TEXT).not.toMatch(/margin-(?:left|right)\s*:\s*-\s*[^;]*100vw/i)
  })

  it('头像使用有意义的替代文本，装饰图不进入可访问名称', () => {
    render(
      <>
        <About />
        <Portal initialChannel="tech" onSelect={() => {}} onSkip={() => {}} />
      </>,
    )
    expect(screen.getByRole('img', { name: 'Dai 的头像' })).toBeInTheDocument()
    expect(document.querySelector('.portal__backdrop img')).toHaveAttribute('alt', '')
  })

  it('Portal 手机布局保留 46svh 封面、四行索引并贴齐底边', () => {
    expect(CSS_TEXT).toMatch(/@media \(max-width:\s*639px\)[\s\S]*?\.portal__backdrop\s*\{[^}]*height:\s*46svh/)
    expect(CSS_TEXT).toMatch(/@media \(max-width:\s*639px\)[\s\S]*?\.portal__card\s*\{[^}]*min-height:\s*58px/)
    expect(CSS_TEXT).toMatch(/@media \(max-width:\s*639px\)[\s\S]*?\.portal__grid\s*\{[^}]*margin-top:\s*auto/)
  })
})
