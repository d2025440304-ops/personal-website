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
