/**
 * CMS 内容的 URL 白名单。
 *
 * 后台写入的链接与图片地址会直接进公开页面的 href / src。服务端 contentvalidate 已经按
 * 「https 或站内根相对路径」把关，这里在渲染层再兜一次：老数据、被绕过的 API 响应、
 * 静态兜底内容都不该把 javascript:/data: 送进访客的浏览器。
 */

const LOCAL_HTTP_ORIGIN = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:[/?#]|$)/
const EMAIL = /^[^\s@<>"'`?#&]+@[^\s@<>"'`?#&]+\.[^\s@<>"'`?#&]+$/

// 控制字符和反斜杠在浏览器里会被折叠或改写成路径分隔符，是绕过 scheme 检查的常见手法。
function hasControlOrBackslash(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0
    if (code < 0x20 || code === 0x7f || char === '\\') return true
  }
  return false
}

function normalize(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed || hasControlOrBackslash(trimmed)) return undefined
  return trimmed
}

/** 只放行 https、站内根相对路径，以及本地开发用的 http://localhost。 */
export function safeHref(value?: string | null): string | undefined {
  const url = normalize(value)
  if (!url) return undefined
  if (url.startsWith('/')) return url.startsWith('//') ? undefined : url
  if (LOCAL_HTTP_ORIGIN.test(url)) return url
  if (!/^https:\/\//i.test(url)) return undefined
  try {
    const parsed = new URL(url)
    if (parsed.host === '' || parsed.username !== '' || parsed.password !== '') return undefined
    return url
  } catch {
    return undefined
  }
}

/** 图片走同一套白名单；单独命名是让调用点表明这是图片地址。 */
export function safeImageSrc(value?: string | null): string | undefined {
  return safeHref(value)
}

/** 邮箱只接受裸地址：拼进 mailto: 时不能靠 ? 或换行追加邮件头。 */
export function safeMailtoHref(email?: string | null): string | undefined {
  const value = normalize(email)
  if (!value || value.length > 254 || !EMAIL.test(value)) return undefined
  return `mailto:${value}`
}
