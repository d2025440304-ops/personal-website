import { describe, expect, it } from 'vitest'
import { safeHref, safeImageSrc, safeMailtoHref } from './url'

describe('CMS URL 白名单', () => {
  it('放行 https、站内相对路径与本地开发地址', () => {
    expect(safeHref('https://github.com/d2025440304-ops')).toBe('https://github.com/d2025440304-ops')
    expect(safeHref('HTTPS://github.com/x')).toBe('HTTPS://github.com/x')
    expect(safeHref('/images/projects/x.webp')).toBe('/images/projects/x.webp')
    expect(safeHref('  /?space=tech ')).toBe('/?space=tech')
    expect(safeHref('http://localhost:8080/media/images/x.webp')).toBe('http://localhost:8080/media/images/x.webp')
    expect(safeHref('http://127.0.0.1:8080/media/images/x.webp')).toBe('http://127.0.0.1:8080/media/images/x.webp')
    expect(safeHref('')).toBeUndefined()
    expect(safeHref(undefined)).toBeUndefined()
  })

  it('挡掉 javascript:/data:/file: 与协议相对地址', () => {
    for (const value of [
      'javascript:alert(1)',
      '  JavaScript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'file:///etc/passwd',
      '//evil.example/x',
      String.raw`/\evil.example/x`,
      'https:/evil.example/x',
      'http://example.com/x',
      'http://localhost.evil.example/x',
      'https://user:pass@example.com/x',
      'https://example.com/line\nbreak',
    ]) {
      expect(safeHref(value), value).toBeUndefined()
    }
  })

  it('图片使用同一套规则', () => {
    expect(safeImageSrc('/images/projects/x.webp')).toBe('/images/projects/x.webp')
    expect(safeImageSrc('javascript:alert(1)')).toBeUndefined()
  })

  it('邮箱只接受裸地址', () => {
    expect(safeMailtoHref('d2025440304@gmail.com')).toBe('mailto:d2025440304@gmail.com')
    expect(safeMailtoHref(' a@b.co ')).toBe('mailto:a@b.co')
    expect(safeMailtoHref('a@b.com?bcc=x@y.com')).toBeUndefined()
    expect(safeMailtoHref('a@b.com\nbcc:x@y.com')).toBeUndefined()
    expect(safeMailtoHref('not-an-email')).toBeUndefined()
    expect(safeMailtoHref('')).toBeUndefined()
  })
})
