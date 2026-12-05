import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

const mediaAsset = {
  id: 'med_test',
  objectKey: 'images/' + 'a'.repeat(64) + '.webp',
  publicUrl: 'http://api.test/media/images/' + 'a'.repeat(64) + '.webp',
  mimeType: 'image/webp',
  width: 512,
  height: 384,
  sizeBytes: 2048,
  sha256: 'a'.repeat(64),
  createdAt: '2026-12-01T00:00:00Z',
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

type MockAdminItem = Omit<typeof adminItem, 'data'> & { data: unknown }

function mockAdminFetch(items: MockAdminItem[] = [adminItem], mediaItems = [mediaAsset], mediaListStatus = 200) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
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
    if (url.includes('/api/v1/admin/media')) {
      if (init?.method === 'POST') {
        return jsonResponse(201, { item: { ...mediaAsset, id: 'med_uploaded' } })
      }
      if (init?.method === 'DELETE') {
        return jsonResponse(200, { ok: true })
      }
      if (mediaListStatus !== 200) {
        return jsonResponse(mediaListStatus, { error: { code: 'internal_error', message: '媒体数据库不可用' } })
      }
      return jsonResponse(200, { items: mediaItems })
    }
    throw new Error(`unexpected fetch ${url}`)
  })
}

async function loginToAdmin() {
  fireEvent.change(await screen.findByLabelText('用户名'), { target: { value: 'admin' } })
  fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'local-password' } })
  fireEvent.click(screen.getByRole('button', { name: '登录' }))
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

  it('登录后以可视化表单加载内容，修改标题保存草稿时发送 PATCH 并提示公开页未变', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const fetchMock = mockAdminFetch()
    vi.stubGlobal('fetch', fetchMock)

    render(<AdminApp />)
    await loginToAdmin()

    expect((await screen.findAllByText('测试笔记')).length).toBeGreaterThan(0)
    expect(screen.getByDisplayValue('note-1')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('标题'), { target: { value: '修改后的笔记' } })
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    expect(await screen.findByText('草稿已保存；公开页面还没有变化。')).toBeInTheDocument()

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/admin/content/'),
      expect.objectContaining({
        method: 'PATCH',
        credentials: 'include',
        headers: expect.objectContaining({ 'X-CSRF-Token': 'csrf-token' }),
        body: expect.stringContaining('"title":"修改后的笔记"'),
      }),
    ))
  })

  it('可视化表单必填校验在本地拦截，不发送到后端', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const fetchMock = mockAdminFetch()
    vi.stubGlobal('fetch', fetchMock)

    render(<AdminApp />)
    await loginToAdmin()
    await screen.findAllByText('测试笔记')

    fireEvent.change(screen.getByLabelText('标题'), { target: { value: '   ' } })
    const patchCallsBefore = fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH').length
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))

    expect(await screen.findByText('「标题」不能为空')).toBeInTheDocument()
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
    await loginToAdmin()
    await screen.findAllByText('第二条笔记')

    fireEvent.change(screen.getByLabelText('标题'), { target: { value: '还没保存的标题' } })
    const listNav = screen.getByRole('navigation', { name: '内容列表' })
    fireEvent.click(within(listNav).getByRole('button', { name: /第二条笔记/ }))

    expect(confirmMock).toHaveBeenCalled()
    expect(screen.getByLabelText('标题')).toHaveValue('还没保存的标题')
    confirmMock.mockRestore()
  })

  it('上传图片使用 multipart FormData，并支持在图片区域直接拖拽上传绑定到当前条目', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const momentData = {
      id: 'moment-1', frameNo: '01A', date: '2026-12', location: '测试', category: '日常', title: '生活切片',
      excerpt: '摘要', exif: '35mm', accentTint: '1 2 3',
    }
    const momentItem = {
      ...adminItem,
      id: 'life-life_moment-moment-1',
      channel: 'life',
      type: 'life_moment',
      slug: 'moment-1',
      data: momentData,
    }
    const fetchMock = mockAdminFetch([momentItem])
    vi.stubGlobal('fetch', fetchMock)

    render(<AdminApp />)
    await loginToAdmin()
    expect(await screen.findByText(/512×384/)).toBeInTheDocument()

    const file = new File(['fake-png'], 'photo.png', { type: 'image/png' })
    const dropzone = screen.getByRole('region', { name: '切片照片拖拽上传区' })
    fireEvent.drop(dropzone, { dataTransfer: { files: [file] } })

    expect(await screen.findByText(/并填入当前条目/)).toBeInTheDocument()
    const uploadCall = fetchMock.mock.calls.find(([url, init]) => String(url).includes('/api/v1/admin/media') && (init as RequestInit | undefined)?.method === 'POST')
    expect(uploadCall).toBeTruthy()
    const init = uploadCall?.[1] as RequestInit
    expect(init.body).toBeInstanceOf(FormData)
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined()
    expect((init.headers as Record<string, string>)['X-CSRF-Token']).toBe('csrf-token')
    expect(screen.getByAltText('切片照片')).toHaveAttribute('src', mediaAsset.publicUrl)
  })

  it('媒体库设为当前图片只更新可视化表单预览，不会自动保存或发布', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const momentData = {
      id: 'moment-1', frameNo: '01A', date: '2026-12', location: '测试', category: '日常', title: '生活切片',
      excerpt: '摘要', exif: '35mm', accentTint: '1 2 3',
    }
    const momentItem = {
      ...adminItem,
      id: 'life-life_moment-moment-1',
      channel: 'life',
      type: 'life_moment',
      slug: 'moment-1',
      data: momentData,
    }
    const fetchMock = mockAdminFetch([momentItem])
    vi.stubGlobal('fetch', fetchMock)

    render(<AdminApp />)
    await loginToAdmin()
    await screen.findByDisplayValue('moment-1')

    fireEvent.click(screen.getAllByRole('button', { name: '设为当前图片' })[0])

    expect(await screen.findByText('图片已应用到当前表单；仍需保存草稿，发布后才会公开。')).toBeInTheDocument()
    expect(screen.getByAltText('切片照片')).toHaveAttribute('src', mediaAsset.publicUrl)
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH')).toBe(false)
  })

  it('媒体列表失败时显示错误状态，不伪装成空媒体库', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const fetchMock = mockAdminFetch([adminItem], [mediaAsset], 500)
    vi.stubGlobal('fetch', fetchMock)

    render(<AdminApp />)
    await loginToAdmin()

    expect(await screen.findByText(/媒体库加载失败：媒体数据库不可用/)).toBeInTheDocument()
    expect(screen.queryByText(/还没有上传图片/)).not.toBeInTheDocument()
  })

  it('移动端支持在内容列表与编辑区之间切屏', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const secondData = { ...noteData, id: 'note-2', title: '第二条笔记' }
    const secondItem = { ...adminItem, id: 'study-study_note-note-2', slug: 'note-2', data: secondData }
    const fetchMock = mockAdminFetch([adminItem, secondItem])
    vi.stubGlobal('fetch', fetchMock)

    const { container } = render(<AdminApp />)
    await loginToAdmin()
    await screen.findAllByText('第二条笔记')

    const layout = container.querySelector('.admin-layout')
    expect(layout).toHaveClass('admin-layout--mobile-list')

    const listNav = screen.getByRole('navigation', { name: '内容列表' })
    fireEvent.click(within(listNav).getByRole('button', { name: /第二条笔记/ }))
    expect(layout).toHaveClass('admin-layout--mobile-editor')

    fireEvent.click(screen.getByRole('button', { name: '实时预览' }))
    expect(layout).toHaveClass('admin-layout--mobile-preview')

    fireEvent.click(screen.getByRole('button', { name: /目录（2）/ }))
    expect(layout).toHaveClass('admin-layout--mobile-list')
  })

  it('支持同屏实时预览按键同步、频道筛选与一键保存并发布', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const heroItem = {
      ...adminItem,
      id: 'tech-hero',
      channel: 'tech',
      type: 'hero',
      slug: 'hero',
      sortOrder: 0,
      data: {
        kicker: 'Dai',
        lines: ['旧大标题'],
        lede: '旧副标题导语',
        primaryLabel: '看项目',
        secondaryLabel: '联系我',
      },
    }
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/api/v1/admin/session')) return jsonResponse(200, { authenticated: false })
      if (url.endsWith('/api/v1/admin/login')) {
        return jsonResponse(200, { authenticated: true, user: { id: 'admin-1', username: 'admin' }, csrfToken: 'csrf-token' })
      }
      if (url.endsWith('/api/v1/admin/content')) return jsonResponse(200, { items: [heroItem, adminItem] })
      if (url.includes('/publish')) return jsonResponse(200, { item: { ...heroItem, version: 2 } })
      if (init?.method === 'PATCH') return jsonResponse(200, { item: { ...heroItem, draftData: JSON.parse(String(init.body)).data } })
      if (url.includes('/revisions')) return jsonResponse(200, { items: [] })
      if (url.includes('/api/v1/admin/media')) return jsonResponse(200, { items: [] })
      throw new Error(`unexpected ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<AdminApp />)
    await loginToAdmin()

    await screen.findByLabelText('首屏导语')
    const preview = screen.getByRole('region', { name: '同屏实时预览' })
    expect(within(preview).getByText('旧副标题导语')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('首屏导语'), { target: { value: '实时更改后的导语' } })
    expect(within(preview).getByText('实时更改后的导语')).toBeInTheDocument()

    // 收起/展开目录与并排预览开关，以及按频道过滤与快捷入口跳转
    fireEvent.click(screen.getByRole('button', { name: '收起目录' }))
    fireEvent.click(screen.getByRole('button', { name: '展开目录' }))
    const filterBar = screen.getByRole('group', { name: '按频道筛选目录' })
    fireEvent.click(within(filterBar).getByRole('button', { name: '学习' }))
    expect(within(screen.getByRole('navigation', { name: '内容列表' })).getByText('测试笔记')).toBeInTheDocument()
    fireEvent.click(within(filterBar).getByRole('button', { name: '全部' }))

    fireEvent.click(screen.getByRole('button', { name: '隐藏并排预览' }))
    expect(screen.queryByRole('region', { name: '同屏实时预览' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '开启并排预览' }))
    expect(screen.getByRole('region', { name: '同屏实时预览' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '保存并发布' }))
    expect(await screen.findByText(/已保存并发布为版本 2/)).toBeInTheDocument()
  })
})
