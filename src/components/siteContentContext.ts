import { createContext, useContext } from 'react'
import { STATIC_SITE_CONTENT, type SiteContent } from '../data/siteContent'

/** 默认静态兜底内容；Provider 拉取并校验 API 内容后再替换。 */
export const SiteContentContext = createContext<SiteContent>(STATIC_SITE_CONTENT)

export function useSiteContent() {
  return useContext(SiteContentContext)
}
