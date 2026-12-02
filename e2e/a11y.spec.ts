import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/**
 * 无障碍扫描：axe-core 对首访区块门、索引层与四个频道空间做规则扫描。
 * 断言没有 critical / serious 级别违规——这是企业级站点 a11y 的最低门槛。
 * （minor 的对比度边缘问题允许存在，真实修复进源码后此基线会自动收紧。）
 *
 * 扫描跑在减弱动效（reduced-motion）的静态渲染态上：
 * 默认动效下技术空间的展台文字被 view() 滚动动画压暗到 0.15 透明度才逐步点亮，
 * axe 量到的是动画中间态的对比度（误报）；减弱动效下内容按最终可读态渲染，
 * 这才是读屏/减弱动效用户实际感知的形态，扫描结果也确定可复现。
 */

test.use({ reducedMotion: 'reduce' })

async function scan(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  return results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
}

test('区块门（首访）：无 critical/serious 无障碍违规', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('dialog', { name: '入场动画' })).toBeVisible()
  const violations = await scan(page)
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
})

test('索引层：无 critical/serious 无障碍违规', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('dai.entered', '1'))
  await page.goto('/?space=tech')
  await page.getByRole('button', { name: '切换门扉' }).click()
  await expect(page.getByRole('dialog', { name: '频道索引' })).toBeVisible()
  const violations = await scan(page)
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
})

for (const [space, section] of [
  ['life', '#moments'],
  ['study', '#tracks'],
  ['thoughts', '#essays'],
  ['tech', '#projects'],
] as const) {
  test(`${space} 空间：无 critical/serious 无障碍违规`, async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('dai.entered', '1'))
    await page.goto(`/?space=${space}`)
    await expect(page.locator(section)).toBeVisible()
    const violations = await scan(page)
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
  })
}
