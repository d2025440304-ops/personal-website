import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { SiteContentProvider } from './components/SiteContentProvider'
import { useSiteContent } from './components/siteContentContext'
import { STATIC_SITE_CONTENT } from './data/siteContent'

function payload() {
  return JSON.parse(JSON.stringify({ channels: STATIC_SITE_CONTENT })) as any
}

function Probe() {
  const { life } = useSiteContent()
  return <p>{life.hero.lede}</p>
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('SiteContentProvider', () => {
  it('首帧使用静态兜底，API 校验通过后替换内容', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const remote = payload()
    remote.channels.life.hero.lede = '来自 API 的新导语'
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => remote })))

    render(<SiteContentProvider><Probe /></SiteContentProvider>)

    expect(screen.getByText(STATIC_SITE_CONTENT.life.hero.lede)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('来自 API 的新导语')).toBeInTheDocument())
  })

  it('API 返回坏形状时保留静态兜底内容', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ channels: {} }) })))
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    render(<SiteContentProvider><Probe /></SiteContentProvider>)

    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(screen.getByText(STATIC_SITE_CONTENT.life.hero.lede)).toBeInTheDocument()
  })
})
