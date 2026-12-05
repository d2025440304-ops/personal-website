import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchSiteContent, parseSiteContent } from './content'
import { STATIC_SITE_CONTENT } from '../data/siteContent'

/** API 返回形状的测试：当前静态兜底内容同时也是 schema 的基准样本。 */
function validPayload() {
  return JSON.parse(JSON.stringify({ channels: STATIC_SITE_CONTENT })) as unknown
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('parseSiteContent', () => {
  it('接受当前公开内容 schema', () => {
    const parsed = parseSiteContent(validPayload())
    expect(parsed).not.toBeNull()
    expect(parsed?.life.moments).toHaveLength(STATIC_SITE_CONTENT.life.moments.length)
    expect(parsed?.study.notes).toHaveLength(STATIC_SITE_CONTENT.study.notes.length)
    expect(parsed?.thoughts.fragments).toHaveLength(STATIC_SITE_CONTENT.thoughts.fragments.length)
    expect(parsed?.tech.projects).toHaveLength(STATIC_SITE_CONTENT.tech.projects.length)
  })

  it('拒绝缺核心字段的 hero', () => {
    const payload = validPayload() as any
    delete payload.channels.life.hero.lede
    expect(parseSiteContent(payload)).toBeNull()
  })

  it('拒绝非法的项目布局，避免后台内容改变前端行为边界', () => {
    const payload = validPayload() as any
    payload.channels.tech.projects[0].layout = 'arbitrary-html'
    expect(parseSiteContent(payload)).toBeNull()
  })

  it('允许自由自定义切片类别和留空可选字段', () => {
    const payload = validPayload() as any
    payload.channels.life.moments[0].category = '胶片随拍'
    payload.channels.life.moments[0].frameNo = ''
    payload.channels.life.moments[0].exif = ''
    const parsed = parseSiteContent(payload)
    expect(parsed).not.toBeNull()
    expect(parsed?.life.moments[0].category).toBe('胶片随拍')
  })
})

describe('fetchSiteContent', () => {
  it('去掉 baseUrl 末尾斜杠并按 no-store 拉取公开内容', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => validPayload(),
    }))
    vi.stubGlobal('fetch', fetchMock)

    const parsed = await fetchSiteContent('http://api.test/')

    expect(parsed.life.hero.lede).toBe(STATIC_SITE_CONTENT.life.hero.lede)
    expect(fetchMock).toHaveBeenCalledWith('http://api.test/api/v1/public/content', expect.objectContaining({
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    }))
  })

  it('HTTP 错误直接抛出，让 Provider 继续用兜底内容', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 503 })))
    await expect(fetchSiteContent('http://api.test')).rejects.toThrow('503')
  })

  it('schema 错误也抛出，而不是把坏数据交给视图', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({ channels: {} }),
    })))
    await expect(fetchSiteContent('http://api.test')).rejects.toThrow('invalid content shape')
  })
})
