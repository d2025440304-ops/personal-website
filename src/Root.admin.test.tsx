import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import type { ComponentType } from 'react'
import { makeMediaQuery } from './test/match-media'

/**
 * Root 的后台分支：URL 里带 ?admin=1 时只加载按需分包的内容后台，
 * 普通访客站点（区块门 / 首屏）根本不该挂上去。
 *
 * 分流判断发生在 Root 模块求值时（new URLSearchParams(window.location.search)），
 * 所以地址必须在 import 之前改好——这也是为什么它单独占一个测试文件。
 */

let Root: ComponentType

beforeAll(async () => {
  window.history.replaceState(null, '', `${window.location.pathname}?admin=1`)
  Root = (await import('./Root')).default
})

beforeEach(() => {
  window.history.replaceState(null, '', `${window.location.pathname}?admin=1`)
  window.matchMedia = (query: string) => makeMediaQuery(query.includes('prefers-reduced-motion'), query)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('Root：内容后台分支', () => {
  it('没配 VITE_API_BASE_URL 时直接提示配置方法，而不是渲染访客站点', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '')

    render(<Root />)

    // 后台 chunk 未落地前 Suspense fallback 是 null：既不闪白，也不误渲染公开站点
    expect(await screen.findByRole('heading', { name: '尚未配置内容 API' })).toBeInTheDocument()
    expect(screen.getByText(/VITE_API_BASE_URL/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: '入场动画' })).toBeNull()
    expect(screen.queryByRole('heading', { level: 1, name: /楼顶的天空/ })).toBeNull()
  })

  it('已配置 API 但会话未登录：落到登录表单，访客首屏不进 DOM', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.test')
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ authenticated: false }),
    }))
    vi.stubGlobal('fetch', fetchMock)

    render(<Root />)

    expect(await screen.findByRole('heading', { name: '作者工作台' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '登录' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: '入场动画' })).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/api/v1/admin/session',
      expect.objectContaining({ credentials: 'include' }),
    )
  })

  it('会话接口失败时把错误显示出来，同时仍给登录入口（后台不会整屏空白）', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.test')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 503,
        json: async () => ({ error: { code: 'unavailable', message: '会话服务暂不可用' } }),
      })),
    )

    render(<Root />)

    expect(await screen.findByText('会话服务暂不可用')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '作者工作台' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('正在检查登录状态…')).toBeNull())
  })
})
