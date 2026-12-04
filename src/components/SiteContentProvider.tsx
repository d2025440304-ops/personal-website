import { useEffect, useState, type ReactNode } from 'react'
import { fetchSiteContent } from '../api/content'
import { STATIC_SITE_CONTENT, type SiteContent } from '../data/siteContent'
import { SiteContentContext } from './siteContentContext'

/**
 * 公开内容 Provider。
 * 第一帧始终使用静态兜底内容，API 返回并校验通过后原位替换；
 * 这样后端未部署、宕机或本地没开 API 时，站点仍然完整可读。
 */
export function SiteContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<SiteContent>(STATIC_SITE_CONTENT)

  useEffect(() => {
    const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim()
    if (!baseUrl) return

    const controller = new AbortController()
    fetchSiteContent(baseUrl, controller.signal)
      .then((remote) => {
        if (!controller.signal.aborted) setContent(remote)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.warn('内容 API 暂不可用，继续使用静态兜底内容。', error)
        }
      })
    return () => controller.abort()
  }, [])

  return <SiteContentContext.Provider value={content}>{children}</SiteContentContext.Provider>
}
