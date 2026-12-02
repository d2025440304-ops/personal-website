import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import ErrorBoundary from './components/ErrorBoundary'

/**
 * 错误边界的契约很简单但很重要：
 * 正常时什么都不做（只渲染子树），渲染期抛错时不把整屏留成空白。
 * 站点是纯客户端渲染，这条兜底是最后一道防线。
 */

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function Boom(): never {
  throw new Error('区块数据缺字段')
}

describe('ErrorBoundary', () => {
  it('子树正常时原样透传，不插入任何额外包装', () => {
    render(
      <ErrorBoundary>
        <p>正常内容</p>
      </ErrorBoundary>,
    )
    expect(screen.getByText('正常内容')).toBeInTheDocument()
    expect(document.querySelector('.crash')).toBeNull()
  })

  it('子树渲染抛错时显示兜底页，并带上错误信息', () => {
    // React 自己也会把错误打到 console.error，这里静音以免污染测试输出
    vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('这个页面没能画出来')).toBeInTheDocument()
    expect(document.querySelector('.crash__detail')?.textContent).toContain('区块数据缺字段')
    expect(screen.getByRole('button', { name: '重新加载' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '回到门扉' })).toBeInTheDocument()
  })

  it('「回到门扉」清掉入场记账再重载', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const reload = vi.fn()
    // jsdom 的 location.reload 不可直接 spy，替换成可观测的函数
    Object.defineProperty(window, 'location', {
      value: { ...window.location, reload },
      configurable: true,
    })
    sessionStorage.setItem('dai.entered', '1')

    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )
    screen.getByRole('button', { name: '回到门扉' }).click()

    expect(sessionStorage.getItem('dai.entered')).toBeNull()
    expect(reload).toHaveBeenCalledOnce()
  })
})
