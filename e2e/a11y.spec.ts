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

test('减弱动效：装饰动画直接停掉，内容落在最终可读态', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('dai.entered', '1'))
  await page.goto('/?space=life')
  await expect(page.locator('#moments')).toBeVisible()

  const styles = await page.evaluate(() => {
    const pick = (selector: string) => {
      const el = document.querySelector(selector)
      return el ? getComputedStyle(el) : null
    }
    const line = pick('.channel-hero__line > span')
    const shutter = pick('.channel-swap')
    const sheen = pick('.text-sheen')
    return {
      lineAnimation: line?.animationName ?? null,
      lineTransform: line?.transform ?? null,
      shutterAnimation: shutter?.animationName ?? 'absent',
      sheenAnimation: sheen?.animationName ?? null,
    }
  })

  // 首屏行不再从遮罩下推上来，标题墨光与频道快门也不再播
  expect(styles.lineAnimation).toBe('none')
  expect(styles.lineTransform).toBe('none')
  expect(styles.shutterAnimation === 'none' || styles.shutterAnimation === 'absent').toBe(true)
  expect(styles.sheenAnimation).toBe('none')

  // 技术首屏的竖切片与黑场白鸽同理：不能停在动画起始态（切片会整片透明、白鸽会浮着）
  await page.goto('/?space=tech')
  await expect(page.locator('#projects')).toBeVisible()
  const tech = await page.evaluate(() => {
    const slice = document.querySelector('.hero__slice')
    const doves = document.querySelector('.doves-break img')
    return {
      sliceOpacity: slice ? getComputedStyle(slice).opacity : null,
      dovesTransform: doves ? getComputedStyle(doves).transform : 'absent',
      dovesAnimation: doves ? getComputedStyle(doves).animationName : 'absent',
    }
  })
  expect(tech.sliceOpacity).toBe('1')
  expect(tech.dovesTransform === 'none' || tech.dovesTransform === 'absent').toBe(true)
  expect(tech.dovesAnimation === 'none' || tech.dovesAnimation === 'absent').toBe(true)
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

/**
 * 默认动效下的扫描（T5/T7）：减弱动效那一组是「更容易量准」的基线，
 * 但真实访客第一眼看到的是带动效的页面，这一组补默认动效形态。
 * 这几处的动效都是 transform / opacity / clip-path 级别的位移与擦除，不改文字的前景与底色；
 * 每处先等进场（首屏行入场 500ms、频道快门 240ms）跑完，量的是最终可读态，结果同样可复现。
 *
 * 技术空间不放进来：展台文字被 view() 滚动动画压暗到 0.15 才逐步点亮，
 * 默认动效下 axe 量到的是动画中间态（已知误报），上面减弱动效那一组已覆盖技术空间。
 */
test.describe('默认动效：无 critical/serious 无障碍违规', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('区块门（首访，挖矿进行中）', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('dialog', { name: '入场动画' })).toBeVisible()
    const violations = await scan(page)
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
  })

  test('索引层', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('dai.entered', '1'))
    await page.goto('/?space=tech')
    await page.getByRole('button', { name: '切换门扉' }).click()
    await expect(page.getByRole('dialog', { name: '频道索引' })).toBeVisible()
    // portal-in 是 220ms 的整层淡入：等它播完，否则量到的是被压在 0.8 透明度上的中间态
    await page.waitForTimeout(400)
    const violations = await scan(page)
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
  })

  for (const [space, section] of [
    ['life', '#moments'],
    ['study', '#notes'],
    ['thoughts', '#essays'],
  ] as const) {
    test(`${space} 空间（首屏行入场 + 频道快门）`, async ({ page }) => {
      await page.addInitScript(() => sessionStorage.setItem('dai.entered', '1'))
      await page.goto(`/?space=${space}`)
      await expect(page.locator(section)).toBeVisible()
      // 等快门与首屏行入场播完：量最终态，不量中间帧
      await page.waitForTimeout(700)
      const violations = await scan(page)
      expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
    })
  }
})
