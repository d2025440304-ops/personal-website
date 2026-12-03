import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'

/**
 * 站点级 SEO 资产契约：分享卡片必须有真实 1200×630 JPEG，
 * JSON-LD 必须是可解析 JSON，避免 meta 看起来写了、实际链接或结构坏掉。
 */

const indexHtml = readFileSync('index.html', 'utf8')
const ogPath = 'public/images/og.jpg'

describe('SEO：分享卡片与结构化数据', () => {
  it('og/twitter 使用 1200×630 大图卡片', () => {
    expect(indexHtml).toContain('property="og:image" content="https://dbexy.me/images/og.jpg"')
    expect(indexHtml).toContain('property="og:image:width" content="1200"')
    expect(indexHtml).toContain('property="og:image:height" content="630"')
    expect(indexHtml).toContain('name="twitter:card" content="summary_large_image"')
    expect(indexHtml).toContain('name="twitter:image" content="https://dbexy.me/images/og.jpg"')
  })

  it('og.jpg 真实存在且为 JPEG 格式', () => {
    expect(existsSync(ogPath)).toBe(true)
    const buf = readFileSync(ogPath)
    expect(buf[0]).toBe(0xff)
    expect(buf[1]).toBe(0xd8)
  })

  it('JSON-LD 可解析，包含 WebSite 与 Person', () => {
    const match = indexHtml.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/)
    expect(match).not.toBeNull()
    const data = JSON.parse(match![1]) as {
      '@graph'?: { '@type'?: string; url?: string; sameAs?: string[] }[]
    }
    const types = data['@graph']?.map((item) => item['@type'])
    expect(types).toContain('WebSite')
    expect(types).toContain('Person')
    const person = data['@graph']?.find((item) => item['@type'] === 'Person')
    expect(person?.url).toBe('https://dbexy.me/')
    expect(person?.sameAs).toContain('https://github.com/d2025440304-ops')
  })
})
