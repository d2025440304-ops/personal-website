import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import AdminApp from './AdminApp'

function jsonResponse(status: number, payload: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  } as Response
}

const noteData = {
  id: 'note-1',
  kind: '笔记',
  date: '2026-12',
  title: '测试笔记',
  topic: '测试',
  summary: '公开摘要',
  takeaways: ['要点'],
}

const adminItem = {
  id: 'study-study_note-note-1',
  channel: 'study',
  type: 'study_note',
  slug: 'note-1',
  status: 'published',
  sortOrder: 1,
  data: noteData,
  version: 1,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
}

function mockAdminFetch(items = [adminItem]) {
  return vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/api/v1/admin/session')) {
      return jsonResponse(200, { authenticated: false })
    }
    if (url.endsWith('/api/v1/admin/login')) {
      return jsonResponse(200, {
        authenticated: true,
        user: { id: 'admin-1', username: 'admin' },
        csrfToken: 'csrf-token',
      })
    }
    if (url.endsWith('/api/v1/admin/content') || url.includes('/api/v1/admin/content?')) {
      return jsonResponse(200, { items })
    }
    const matchedItem = items.find((item) => url.endsWith(`/api/v1/admin/content/${encodeURIComponent(item.id)}`))
    if (matchedItem) {
      return jsonResponse(200, { item: { ...matchedItem, draftData: matchedItem.data, draftUpdatedAt: '2026-12-01T01:00:00Z' } })
    }
    if (url.includes('/revisions')) {
      return jsonResponse(200, { items: [] })
    }
    throw new Error(`unexpected fetch ${url}`)
  })
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('AdminApp', () => {
  it('未配置 API 时给出明确配置提示，而不是空白页', () => {
    vi.stubEnv('VITE_API_BASE_URL', '')
    render(<AdminApp />)
    expect(screen.getByText('尚未配置内容 API')).toBeInTheDocument()
  })

  it('登录后加载内容列表，保存草稿时发送 PATCH 并提示公开页未变', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const fetchMock = mockAdminFetch()
    vi.stubGlobal('fetch', fetchMock)

    render(<AdminApp />)
    fireEvent.change(await screen.findByLabelText('用户名'), { target: { value: 'admin' } })
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'local-password' } })
    fireEvent.click(screen.getByRole('button', { name: '登录' }))

    expect((await screen.findAllByText('测试笔记')).length).toBeGreaterThan(0)
    expect(screen.getByDisplayValue('note-1')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    expect(await screen.findByText('草稿已保存；公开页面还没有变化。')).toBeInTheDocument()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/admin/content/'),
      expect.objectContaining({
        method: 'PATCH',
        credentials: 'include',
        headers: expect.objectContaining({ 'X-CSRF-Token': 'csrf-token' }),
      }),
    ))
  })

  it('JSON 语法错误在本地拦截，不发送到后端', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const fetchMock = mockAdminFetch()
    vi.stubGlobal('fetch', fetchMock)

    render(<AdminApp />)
    fireEvent.change(await screen.findByLabelText('用户名'), { target: { value: 'admin' } })
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'local-password' } })
    fireEvent.click(screen.getByRole('button', { name: '登录' }))
    await screen.findAllByText('测试笔记')

    fireEvent.change(screen.getByLabelText('结构化内容 JSON'), { target: { value: '{broken' } })
    const patchCallsBefore = fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH').length
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))

    expect(await screen.findByText(/JSON 语法错误/)).toBeInTheDocument()
    const patchCallsAfter = fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH').length
    expect(patchCallsAfter).toBe(patchCallsBefore)
  })
  it('切换条目前会拦截未保存输入，避免静默丢草稿', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const secondData = { ...noteData, id: 'note-2', title: '第二条笔记' }
    const secondItem = { ...adminItem, id: 'study-study_note-note-2', slug: 'note-2', data: secondData }
    const fetchMock = mockAdminFetch([adminItem, secondItem])
    vi.stubGlobal('fetch', fetchMock)
    const confirmMock = vi.spyOn(window, 'confirm').mockReturnValue(false)

    render(<AdminApp />)
    fireEvent.change(await screen.findByLabelText('用户名'), { target: { value: 'admin' } })
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'local-password' } })
    fireEvent.click(screen.getByRole('button', { name: '登录' }))
    await screen.findAllByText('第二条笔记')

    fireEvent.change(screen.getByLabelText('结构化内容 JSON'), { target: { value: '{broken' } })
    fireEvent.click(screen.getByRole('button', { name: /第二条笔记/ }))

    expect(confirmMock).toHaveBeenCalled()
    expect(screen.getByLabelText('结构化内容 JSON')).toHaveValue('{broken')
    confirmMock.mockRestore()
  })

})
