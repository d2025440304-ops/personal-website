import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * index.html 的 <head> 契约测试。
 * 这个站点经历过多轮大重构，meta 曾在合并中被整段回退：
 * og:image 与 public/images/avatar.webp 一度从快照里消失（生产站的分享卡片随之变死链）。
 * CI 读文件断言关键字段存在，杜绝再次静默丢失。
 */

const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8')

const mustContain = (needle: string, why: string) => {
  it(`${why}`, () => {
    expect(html).toContain(needle)
  })
}

describe('index.html head 契约', () => {
  mustContain('<link rel="canonical" href="https://dbexy.me/" />', 'canonical 指向自定义域名根路径')
  mustContain('<meta property="og:image" content="https://dbexy.me/images/avatar.webp" />', 'og:image 指向库内真实存在的头像资源')
  mustContain('<meta name="twitter:card"', 'twitter:card 存在（部分客户端没有它不渲染分享卡片）')
  mustContain('<meta name="twitter:image"', 'twitter:image 存在')
  mustContain('lang="zh-CN"', '语言标记保留')
  mustContain('<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />', 'viewport 含 viewport-fit=cover（移动端安全区依赖）')
  it('public/ 里有 og:image 引用的资源与 robots.txt', () => {
    expect(readFileSync(resolve(__dirname, '../public/images/avatar.webp'))).toBeTruthy()
    expect(readFileSync(resolve(__dirname, '../public/robots.txt'), 'utf8')).toContain('Sitemap:')
  })
  it('favicon 用绝对根路径（与 vite base="/" 一致，子路径部署才不会解析错位）', () => {
    expect(html).toContain('href="/favicon.svg"')
    expect(html).not.toContain('href="./favicon.svg"')
  })
})
