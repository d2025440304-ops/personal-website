import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'

/**
 * 站点级 SEO 资产契约：分享卡片必须有真实 1200×630 PNG，
 * JSON-LD 必须是可解析 JSON，避免 meta 看起来写了、实际链接或结构坏掉。
 */

const indexHtml = readFileSync('index.html', 'utf8')
const ogPath = 'public/images/og.png'

describe('SEO：分享卡片与结构化数据', () => {
  it('og/twitter 使用 1200×630 大图卡片', () => {
    expect(indexHtml).toContain('property="og:image" content="https://dbexy.me/images/og.png"')
    expect(indexHtml).toContain('property="og:image:width" content="1200"')
    expect(indexHtml).toContain('property="og:image:height" content="630"')
    expect(indexHtml).toContain('name="twitter:card" content="summary_large_image"')
    expect(indexHtml).toContain('name="twitter:image" content="https://dbexy.me/images/og.png"')
  })

  it('og.png 真实存在且 PNG 头尺寸为 1200×630', () => {
    expect(existsSync(ogPath)).toBe(true)
    const buf = readFileSync(ogPath)
    expect(buf.subarray(1, 4).toString('ascii')).toBe('PNG')
    expect(buf.readUInt32BE(16)).toBe(1200)
    expect(buf.readUInt32BE(20)).toBe(630)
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
