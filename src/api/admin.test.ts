import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminApiError, listAdminContent, loginAdmin, saveAdminDraft, uploadAdminMedia } from './admin'

function jsonResponse(status: number, payload: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  } as Response
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('admin api client', () => {
  it('登录请求带 Cookie，以便浏览器保存 HttpOnly Session', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/')
    const fetchMock = vi.fn(async () => jsonResponse(200, { authenticated: true, csrfToken: 'csrf' }))
    vi.stubGlobal('fetch', fetchMock)

    await loginAdmin('admin', 'secret-password')

    expect(fetchMock).toHaveBeenCalledWith('http://api.test/api/v1/admin/login', expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
    }))
  })

  it('保存草稿显式发送 X-CSRF-Token', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const item = {
      id: 'study-study_note-note-1', channel: 'study', type: 'study_note', slug: 'note-1', status: 'draft', sortOrder: 1,
      data: {}, version: 1, createdAt: '', updatedAt: '',
    }
    const fetchMock = vi.fn(async () => jsonResponse(200, { item }))
    vi.stubGlobal('fetch', fetchMock)

    await saveAdminDraft(item.id, { slug: 'note-1', sortOrder: 1, data: {} }, 'csrf-token')

    expect(fetchMock).toHaveBeenCalledWith(
      `http://api.test/api/v1/admin/content/${encodeURIComponent(item.id)}`,
      expect.objectContaining({
        method: 'PATCH',
        credentials: 'include',
        headers: expect.objectContaining({ 'X-CSRF-Token': 'csrf-token' }),
      }),
    )
  })

  it('服务端错误保留 code/message，便于后台展示真实原因', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(400, {
      error: { code: 'invalid_content_data', message: 'field title must be a non-empty string' },
    })))

    const promise = listAdminContent()
    await expect(promise).rejects.toMatchObject({
      status: 400,
      code: 'invalid_content_data',
      message: 'field title must be a non-empty string',
    })
  })

  it('响应形状不对时拒绝进入 React 状态', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(200, { items: [{ broken: true }] })))
    await expect(listAdminContent()).rejects.toBeInstanceOf(AdminApiError)
  })
  it('上传媒体使用 FormData 和 CSRF，不手工设置 multipart Content-Type', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const asset = {
      id: 'med_1', objectKey: 'images/hash.webp', publicUrl: 'http://api.test/media/images/hash.webp', mimeType: 'image/webp',
      width: 64, height: 64, sizeBytes: 100, sha256: 'hash', createdAt: '2026-12-01T00:00:00Z',
    }
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => jsonResponse(201, { item: asset }))
    vi.stubGlobal('fetch', fetchMock)

    const file = new File(['png'], 'test.png', { type: 'image/png' })
    await expect(uploadAdminMedia(file, 'csrf-token')).resolves.toMatchObject({ id: 'med_1', width: 64 })

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(init.method).toBe('POST')
    expect(init.body).toBeInstanceOf(FormData)
    const headers = init.headers as Record<string, string>
    expect(headers['X-CSRF-Token']).toBe('csrf-token')
    expect(headers['Content-Type']).toBeUndefined()
  })

})
