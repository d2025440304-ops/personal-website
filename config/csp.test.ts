import { describe, expect, it } from 'vitest'
import { buildContentSecurityPolicy, injectContentSecurityPolicy, inlineScriptHashes } from './csp.ts'

const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <script type="application/ld+json">
      {"@context":"https://schema.org"}
    </script>
    <script type="module" crossorigin src="/assets/index-abc.js"></script>
    <title>Dai</title>
  </head>
  <body><div id="root"></div></body>
</html>`

describe('构建期 CSP', () => {
  it('只哈希内联脚本，外链脚本不算', () => {
    const hashes = inlineScriptHashes(html)
    expect(hashes).toHaveLength(1)
    expect(hashes[0]).toMatch(/^'sha256-[A-Za-z0-9+/=]{43}[A-Za-z0-9+/=]?'$/)
  })

  it('script-src 用哈希而不是 unsafe-inline', () => {
    const policy = buildContentSecurityPolicy(html)
    expect(policy).toContain("script-src 'self' 'sha256-")
    expect(policy).not.toContain("script-src 'self' 'unsafe-inline'")
    expect(policy).toContain("object-src 'none'")
    expect(policy).toContain("base-uri 'none'")
    expect(policy).toContain("default-src 'self'")
  })

  it('connect-src 只额外放行配置的 API 源', () => {
    expect(buildContentSecurityPolicy(html, 'https://api.dbexy.me/')).toContain(
      "connect-src 'self' https://api.dbexy.me",
    )
    expect(buildContentSecurityPolicy(html, '')).toContain("connect-src 'self'")
    expect(buildContentSecurityPolicy(html, 'not a url')).toContain("connect-src 'self'")
  })

  it('img-src 放行 https 媒体与 API 源本身', () => {
    // CMS 图片可能来自对象存储（https）或 API 自己直出的 /media/ 路径；
    // 本地与自建环境的媒体是 http://localhost:8080/media/...，只在 https: 之下会被整片挡掉。
    const withApi = buildContentSecurityPolicy(html, 'http://localhost:8080')
    expect(withApi).toContain("img-src 'self' data: blob: https: http://localhost:8080")
    expect(withApi).toContain("media-src 'self' http://localhost:8080")

    const withoutApi = buildContentSecurityPolicy(html)
    expect(withoutApi).toContain("img-src 'self' data: blob: https:")
    expect(withoutApi).toContain("media-src 'self'")
    expect(withoutApi.trimEnd().endsWith("frame-src 'none'")).toBe(true)
  })

  it('API 地址会被归一化成源（去掉路径与结尾斜杠）', () => {
    const policy = buildContentSecurityPolicy(html, 'https://api.dbexy.me/api/v1/')
    expect(policy).toContain('connect-src \'self\' https://api.dbexy.me')
    expect(policy).not.toContain('/api/v1')
  })

  it('meta 紧跟 head 注入且可重复执行', () => {
    const once = injectContentSecurityPolicy(html, 'https://api.dbexy.me')
    expect(once).toContain('<head>\n    <meta http-equiv="Content-Security-Policy"')
    expect(once.indexOf('Content-Security-Policy')).toBeLessThan(once.indexOf('application/ld+json'))
    expect(injectContentSecurityPolicy(once)).toBe(once)
  })

  it('策略里不出现双引号，放进 content 属性不会被截断', () => {
    const policy = buildContentSecurityPolicy(html, 'https://api.dbexy.me')
    expect(policy).not.toContain('"')
  })
})
