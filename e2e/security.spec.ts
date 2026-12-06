import { expect, test } from '@playwright/test'

/**
 * 静态产物没有响应头可改：dbexy.me 在 GitHub Pages 上，安全边界只能靠产物里的 CSP meta。
 * 这组用例防的是「策略写了但没注入」「注入后把站点脚本一起挡死」「security.txt 没跟着发布」。
 */
test('产物带 CSP meta 且站点脚本照常执行', async ({ page }) => {
  const violations: string[] = []
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) violations.push(message.text())
  })
  page.on('pageerror', (error) => violations.push(error.message))

  await page.goto('/')

  const meta = page.locator('meta[http-equiv="Content-Security-Policy"]')
  await expect(meta).toHaveCount(1)
  const policy = await meta.getAttribute('content')
  expect(policy).toContain("default-src 'self'")
  expect(policy).toContain("object-src 'none'")
  expect(policy).toMatch(/script-src 'self' 'sha256-[^']+'/)
  expect(policy).not.toContain("script-src 'self' 'unsafe-inline'")

  // 策略生效但没误伤：首访区块门（React + Canvas）正常挂载，JSON-LD 还在文档里
  await expect(page.getByRole('dialog', { name: '入场动画' })).toBeVisible()
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1)
  expect(violations, violations.join('\n')).toEqual([])
})

test('security.txt 随产物发布', async ({ request }) => {
  const response = await request.get('/.well-known/security.txt')
  expect(response.status()).toBe(200)
  expect(await response.text()).toContain('Contact:')
})
