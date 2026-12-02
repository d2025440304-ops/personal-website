import { expect, test } from '@playwright/test'

/**
 * 视觉冒烟（@visual）：对门扉与四个频道空间做截图基线对比。
 *   - 开启减弱动效（reducedMotion: 'reduce'）让首屏入场动画直接定格，帧确定可对比
 *   - 基线截图与平台/显卡相关：CI 上默认跳过，本地显式开启：
 *       E2E_VISUAL=1 npx playwright test --grep @visual
 *     首次生成基线：同命令加 --update-snapshots
 *   - 容差 2%，吸收字体亚像素渲染差异
 */

test.skip(!process.env.E2E_VISUAL, '视觉基线对比需显式开启：E2E_VISUAL=1')

test.use({ reducedMotion: 'reduce' })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('dai.entered', '1'))
})

test.describe('视觉冒烟 @visual', () => {
  test('门扉索引层 @visual', async ({ page }) => {
    await page.goto('/?space=tech')
    await page.getByRole('button', { name: '切换门扉' }).click()
    await expect(page.getByRole('dialog', { name: '频道索引' })).toBeVisible()
    await expect(page).toHaveScreenshot('portal.png', { maxDiffPixelRatio: 0.02 })
  })

  for (const [space, section] of [
    ['life', '#moments'],
    ['study', '#tracks'],
    ['thoughts', '#essays'],
    ['tech', '#projects'],
  ] as const) {
    test(`${space} 空间首屏 @visual`, async ({ page }) => {
      await page.goto(`/?space=${space}`)
      await expect(page.locator(section)).toBeVisible()
      await page.evaluate(() => window.scrollTo(0, 0))
      await expect(page).toHaveScreenshot(`${space}.png`, { maxDiffPixelRatio: 0.02 })
    })
  }
})
