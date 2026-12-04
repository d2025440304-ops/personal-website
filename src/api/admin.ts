/** 管理后台 API client；所有请求都带 Cookie，并在变更请求里显式发送服务端绑定的 CSRF token。 */

export class AdminApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'AdminApiError'
    this.status = status
    this.code = code
  }
}

export type AdminSession = {
  authenticated: boolean
  user?: {
    id: string
    username: string
  }
  csrfToken?: string
  expiresAt?: string
}

export type AdminContentItem = {
  id: string
  channel: string
  type: string
  slug: string
  status: 'draft' | 'published' | 'archived'
  sortOrder: number
  data: unknown
  draftData?: unknown
  draftSlug?: string
  draftSortOrder?: number
  version: number
  createdAt: string
  updatedAt: string
  publishedAt?: string
  draftUpdatedAt?: string
}


export type AdminMediaAsset = {
  id: string
  objectKey: string
  publicUrl: string
  mimeType: 'image/webp'
  width: number
  height: number
  sizeBytes: number
  sha256: string
  uploadedBy?: string
  createdAt: string
}

export type AdminRevision = {
  contentItemId: string
  version: number
  data: unknown
  createdAt: string
}

function adminBaseUrl() {
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim()
  if (!baseUrl) {
    throw new AdminApiError(0, 'missing_api_base_url', '尚未配置 VITE_API_BASE_URL，无法连接内容 API')
  }
  return baseUrl.replace(/\/+$/, '')
}

async function parseResponse(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

async function adminRequest<T>(path: string, options: {
  method?: string
  body?: unknown
  csrfToken?: string
} = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const isMultipart = options.body instanceof FormData
  if (options.body !== undefined && !isMultipart) headers['Content-Type'] = 'application/json'
  if (options.csrfToken) headers['X-CSRF-Token'] = options.csrfToken

  let requestBody: BodyInit | undefined
  if (options.body !== undefined) {
    requestBody = isMultipart ? options.body as FormData : JSON.stringify(options.body)
  }

  let response: Response
  try {
    response = await fetch(`${adminBaseUrl()}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers,
      body: requestBody,
    })
  } catch (error) {
    throw new AdminApiError(0, 'network_error', error instanceof Error ? error.message : '网络请求失败')
  }

  const payload = await parseResponse(response)
  if (!response.ok) {
    const errorPayload = typeof payload === 'object' && payload !== null && 'error' in payload
      ? payload.error as { code?: unknown; message?: unknown }
      : null
    throw new AdminApiError(
      response.status,
      typeof errorPayload?.code === 'string' ? errorPayload.code : 'api_error',
      typeof errorPayload?.message === 'string' ? errorPayload.message : `API 返回 ${response.status}`,
    )
  }
  return payload as T
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isAdminContentItem(value: unknown): value is AdminContentItem {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.channel === 'string' &&
    typeof value.type === 'string' &&
    typeof value.slug === 'string' &&
    (value.status === 'draft' || value.status === 'published' || value.status === 'archived') &&
    typeof value.sortOrder === 'number' &&
    'data' in value &&
    typeof value.version === 'number'
  )
}


function isAdminMediaAsset(value: unknown): value is AdminMediaAsset {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.objectKey === 'string' &&
    typeof value.publicUrl === 'string' &&
    value.mimeType === 'image/webp' &&
    typeof value.width === 'number' &&
    typeof value.height === 'number' &&
    typeof value.sizeBytes === 'number' &&
    typeof value.sha256 === 'string'
  )
}

function requireMediaItem(payload: unknown): AdminMediaAsset {
  if (!isRecord(payload) || !isAdminMediaAsset(payload.item)) {
    throw new AdminApiError(0, 'invalid_response', '媒体响应格式不正确')
  }
  return payload.item
}

function requireItemList(payload: unknown): AdminContentItem[] {
  if (!isRecord(payload) || !Array.isArray(payload.items) || !payload.items.every(isAdminContentItem)) {
    throw new AdminApiError(0, 'invalid_response', '内容列表响应格式不正确')
  }
  return payload.items
}

function requireItem(payload: unknown): AdminContentItem {
  if (!isRecord(payload) || !isAdminContentItem(payload.item)) {
    throw new AdminApiError(0, 'invalid_response', '内容响应格式不正确')
  }
  return payload.item
}

export async function fetchAdminSession(): Promise<AdminSession> {
  const payload = await adminRequest<AdminSession>('/api/v1/admin/session')
  if (typeof payload.authenticated !== 'boolean') {
    throw new AdminApiError(0, 'invalid_response', '登录状态响应格式不正确')
  }
  return payload
}

export function loginAdmin(username: string, password: string) {
  return adminRequest<AdminSession>('/api/v1/admin/login', {
    method: 'POST',
    body: { username, password },
  })
}

export function logoutAdmin(csrfToken: string) {
  return adminRequest<{ ok: boolean }>('/api/v1/admin/logout', { method: 'POST', csrfToken })
}

export async function listAdminContent() {
  return requireItemList(await adminRequest<unknown>('/api/v1/admin/content'))
}

export async function createAdminContent(input: {
  channel: string
  type: string
  slug: string
  sortOrder: number
  data: unknown
}, csrfToken: string) {
  return requireItem(await adminRequest<unknown>('/api/v1/admin/content', { method: 'POST', body: input, csrfToken }))
}

export async function saveAdminDraft(id: string, input: {
  slug: string
  sortOrder: number
  data: unknown
}, csrfToken: string) {
  return requireItem(await adminRequest<unknown>(`/api/v1/admin/content/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
    csrfToken,
  }))
}

export async function publishAdminContent(id: string, csrfToken: string) {
  return requireItem(await adminRequest<unknown>(`/api/v1/admin/content/${encodeURIComponent(id)}/publish`, { method: 'POST', csrfToken }))
}

export async function unpublishAdminContent(id: string, csrfToken: string) {
  return requireItem(await adminRequest<unknown>(`/api/v1/admin/content/${encodeURIComponent(id)}/unpublish`, { method: 'POST', csrfToken }))
}

export function deleteAdminContent(id: string, csrfToken: string) {
  return adminRequest<{ ok: boolean }>(`/api/v1/admin/content/${encodeURIComponent(id)}`, { method: 'DELETE', csrfToken })
}

export async function listAdminRevisions(id: string) {
  const payload = await adminRequest<unknown>(`/api/v1/admin/content/${encodeURIComponent(id)}/revisions`)
  if (!isRecord(payload) || !Array.isArray(payload.items)) {
    throw new AdminApiError(0, 'invalid_response', '版本列表响应格式不正确')
  }
  return payload.items as AdminRevision[]
}

export async function restoreAdminRevision(id: string, version: number, csrfToken: string) {
  return requireItem(await adminRequest<unknown>(`/api/v1/admin/content/${encodeURIComponent(id)}/restore/${version}`, { method: 'POST', csrfToken }))
}

export async function listAdminMedia(limit = 100) {
  const payload = await adminRequest<unknown>(`/api/v1/admin/media?limit=${encodeURIComponent(String(limit))}`)
  if (!isRecord(payload) || !Array.isArray(payload.items) || !payload.items.every(isAdminMediaAsset)) {
    throw new AdminApiError(0, 'invalid_response', '媒体列表响应格式不正确')
  }
  return payload.items
}

export async function uploadAdminMedia(file: File, csrfToken: string) {
  const formData = new FormData()
  formData.set('file', file)
  return requireMediaItem(await adminRequest<unknown>('/api/v1/admin/media', { method: 'POST', body: formData, csrfToken }))
}

export function deleteAdminMedia(id: string, csrfToken: string) {
  return adminRequest<{ ok: boolean }>(`/api/v1/admin/media/${encodeURIComponent(id)}`, { method: 'DELETE', csrfToken })
}
