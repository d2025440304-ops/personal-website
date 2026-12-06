import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import Root from './Root'
import { STATIC_SITE_CONTENT } from './data/siteContent'
import { makeMediaQuery } from './test/match-media'

/**
 * Root 是真正把三层拼起来的地方：ErrorBoundary 由 main.tsx 负责，Root 自己决定
 * 「访客站点（SiteContentProvider + App）」还是「内容后台（lazy AdminApp）」。
 *
 * 这里不做子组件 mock：只有让真实 App 挂上去，才能证明 Provider 的内容确实流进了首屏，
 * 而不是「Provider 渲染了，但 App 读的是别的 context」这种装配错位。
 * 后台分支（?admin=1）在 Root.admin.test.tsx，因为分流发生在模块求值时，一个文件只能测一种。
 */

beforeEach(() => {
  sessionStorage.clear()
  window.history.replaceState(null, '', window.location.pathname)
  // 减弱动效命中：区块门同步定格，jsdom 里不需要等打字与挖矿的时间线
  window.matchMedia = (query: string) => makeMediaQuery(query.includes('prefers-reduced-motion'), query)
})

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', window.location.pathname)
  window.matchMedia = (query: string) => makeMediaQuery(false, query)
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('Root：访客分支', () => {
  it('无 admin 参数时挂载真实站点：区块门在场，首屏标题来自内容上下文', () => {
    render(<Root />)

    // 门扉与主页同时存在：Root 没有把 App 包错层，也没有提前卸载门
    expect(screen.getByRole('dialog', { name: '入场动画' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '楼顶的天空很宽，楼下的代码很长。',
    )
    expect(document.querySelector('.site')).toHaveAttribute('data-intro', 'hold')
  })

  it('SiteContentProvider 真的包住了 App：API 内容到位后首屏原地替换', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.test')
    const remote = JSON.parse(JSON.stringify({ channels: STATIC_SITE_CONTENT })) as {
      channels: { tech: { hero: { lines: string[] } } }
    }
    remote.channels.tech.hero.lines = ['来自 API 的第一行', '来自 API 的第二行']
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => remote }))
    vi.stubGlobal('fetch', fetchMock)

    render(<Root />)

    // 第一帧是静态兜底：即便 API 很慢，首屏也不是空白
    expect(screen.getByText('楼顶的天空很宽，')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('来自 API 的第一行')).toBeInTheDocument())
    expect(screen.queryByText('楼顶的天空很宽，')).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/api/v1/public/content',
      expect.objectContaining({ cache: 'no-store' }),
    )
  })

  it('API 不可用时访客仍能看到完整首屏（失败不白屏）', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.test')
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))))
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    render(<Root />)

    await waitFor(() => expect(console.warn).toHaveBeenCalled())
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '楼顶的天空很宽，楼下的代码很长。',
    )
    expect(screen.getByRole('dialog', { name: '入场动画' })).toBeInTheDocument()
  })
})
