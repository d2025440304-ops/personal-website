import { createHash } from 'node:crypto'

/**
 * 静态站的 CSP：dbexy.me 由 GitHub Pages 托管，响应头改不了，只能把策略写进产物里的 meta。
 *
 * 策略按构建时真实存在的内联脚本算 sha256，而不是给 script-src 开 'unsafe-inline'：
 * index.html 里只有 JSON-LD 一段内联脚本，其余脚本都是打包产物里的同源文件。
 */
const INLINE_SCRIPT = /<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi
const CSP_META = /<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]*>/i

export function inlineScriptHashes(html: string): string[] {
  const hashes: string[] = []
  for (const match of html.matchAll(INLINE_SCRIPT)) {
    const content = match[1]
    if (!content.trim()) continue
    const digest = createHash('sha256').update(content, 'utf8').digest('base64')
    hashes.push(`'sha256-${digest}'`)
  }
  return hashes
}

function apiOrigin(apiBaseUrl: string | undefined): string | undefined {
  const trimmed = apiBaseUrl?.trim()
  if (!trimmed) return undefined
  try {
    const { origin } = new URL(trimmed)
    return origin === 'null' ? undefined : origin
  } catch {
    return undefined
  }
}

export function buildContentSecurityPolicy(html: string, apiBaseUrl?: string): string {
  const scriptSrc = ["'self'", ...inlineScriptHashes(html)].join(' ')
  const api = apiOrigin(apiBaseUrl)
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    // React 用 style 属性做动画延迟和 hue 变量，构建产物里也没有可哈希的样式块。
    "style-src 'self' 'unsafe-inline'",
    // 访客图片来自同源产物、媒体服务的 https 域名，或 API 本身。
    // API 源必须显式列出：本地与自建环境的媒体地址是 http://localhost:8080/media/...，
    // 只写 https: 会让这些构建的 CMS 图片全部被挡（CSP 是按产物固定的，不能回退到开发态）。
    `img-src 'self' data: blob: https:${api ? ` ${api}` : ''}`,
    "font-src 'self'",
    `connect-src ${api ? `'self' ${api}` : "'self'"}`,
    // 媒体文件同样可能由 API 源直出（本地开发与自建部署）。
    `media-src 'self'${api ? ` ${api}` : ''}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-src 'none'",
  ].join('; ')
}

/** meta 只对出现在它之后的内容生效，因此紧跟 <head> 注入；重复调用不会叠加第二个 meta。 */
export function injectContentSecurityPolicy(html: string, apiBaseUrl?: string): string {
  if (CSP_META.test(html)) return html
  const policy = buildContentSecurityPolicy(html, apiBaseUrl)
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}" />`
  const head = /<head[^>]*>/i.exec(html)
  if (!head) return `${meta}\n${html}`
  const index = head.index + head[0].length
  return `${html.slice(0, index)}\n    ${meta}${html.slice(index)}`
}
