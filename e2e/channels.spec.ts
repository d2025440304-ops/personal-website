import { expect, test } from '@playwright/test'

/**
 * 四个频道空间的直接内容与交互（绕过开场动画：
 * 用 sessionStorage 标记已入场 + ?space= 参数直达，等价于回访用户）。
 * 覆盖真实浏览器里的 lightbox、试玩切换、代码面板步进、筛选器。
 */

type Space = 'life' | 'study' | 'thoughts' | 'tech'

async function gotoSpace(page: import('@playwright/test').Page, space: Space) {
  await page.addInitScript(() => sessionStorage.setItem('dai.entered', '1'))
  await page.goto(`/?space=${space}`)
}

test.describe('频道空间内容', () => {
  for (const [space, sections] of [
    ['life', ['moments', 'rhythm']],
    ['study', ['tracks', 'notes']],
    ['thoughts', ['essays', 'fragments']],
    ['tech', ['projects', 'about']],
  ] as const) {
    test(`${space}：章节齐备，导航高亮当前频道`, async ({ page }) => {
      await gotoSpace(page, space)
      for (const id of sections) {
        await expect(page.locator(`#${id}`)).toBeVisible()
      }
      const tab = { life: '生活', study: '学习', thoughts: '感悟', tech: '技术' }[space]
      await expect(page.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true')
    })
  }

  test('生活：筛选切片 + 放大层 Esc 关闭', async ({ page }) => {
    await gotoSpace(page, 'life')
    const cards = page.locator('.moment')
    expect(await cards.count()).toBeGreaterThan(3)

    await page.getByRole('button', { name: '城市', exact: true }).click()
    await expect(page.locator('.moment')).toHaveCount(2)

    await page.getByRole('button', { name: '全部', exact: true }).click()

    // 放大层
    await cards.first().click()
    const modal = page.getByRole('dialog')
    await expect(modal).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(modal).toBeHidden()
  })

  test('学习：笔记展开互斥', async ({ page }) => {
    await gotoSpace(page, 'study')
    // note__body 渲染在 .note 之内、trigger 的兄弟位，断言从 .note 上取
    const notes = page.locator('.note')
    const triggers = page.locator('.note__trigger')

    // 默认第一条展开
    await expect(page.locator('.note--open')).toHaveCount(1)
    await triggers.nth(1).click()
    await expect(page.locator('.note--open')).toHaveCount(1)
    await expect(notes.nth(1).locator('.note__body')).toBeVisible()
    await expect(notes.first().locator('.note__body')).toBeHidden()
  })

  test('感悟：札记展开与主题筛选', async ({ page }) => {
    await gotoSpace(page, 'thoughts')
    // 筛选按钮与札记触发按钮同名片段撞车（「秩序」筛选 vs 「· 秩序 2026-11」），按精确名取
    await page.getByRole('button', { name: '秩序', exact: true }).click()
    await expect(page.locator('.essay')).toHaveCount(2)

    // 默认展开的是全量首篇（01 秩序篇），筛后仍排第一；点第二篇（收起态）读全文
    const second = page.locator('.essay').nth(1)
    await second.getByRole('button').click()
    await expect(second.locator('.essay__full')).toBeVisible()
  })

  test('技术：lightbox 放大 + Esc + 焦点管理', async ({ page }) => {
    await gotoSpace(page, 'tech')
    await page.getByRole('button', { name: '放大查看 QuickTranslate 截图' }).click()

    const dialog = page.getByRole('dialog', { name: 'QuickTranslate 原图预览' })
    await expect(dialog).toBeVisible()
    // 打开时锁滚动
    await expect(page.locator('html')).toHaveCSS('overflow', 'hidden')
    // 焦点在关闭按钮上，Esc 关闭
    await expect(page.getByRole('button', { name: '关闭' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    // 焦点归还触发按钮
    await expect(page.getByRole('button', { name: '放大查看 QuickTranslate 截图' })).toBeFocused()
  })

  test('技术：试玩切换真实组件', async ({ page }) => {
    await gotoSpace(page, 'tech')
    // 按钮文案在「试玩四路竞速 / 返回截图」两态间切换（aria-pressed 表状态），名字要能匹配两态
    const toggle = page.getByRole('button', { name: /试玩四路竞速|返回截图/ })
    await toggle.click()
    await expect(page.locator('.demo--qt')).toBeVisible()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')

    // 四路竞速能真的跑起来
    await page.getByRole('button', { name: '立即翻译' }).click()
    await expect(page.locator('.qt__ep--won')).toBeVisible()

    await page.getByRole('button', { name: '返回截图' }).click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  })

  test('技术：代码面板单步推进', async ({ page }) => {
    await gotoSpace(page, 'tech')
    const step = page.getByRole('button', { name: '单步' })
    const firstCell = page.locator('.code__cell').first()

    await expect(firstCell).toHaveClass(/code__cell--raw/)
    await step.click()
    // 第一步 a[0]=4 == key：i 右移，首格进入等值段
    await expect(firstCell).toHaveClass(/code__cell--eq/)
    // 持续单步到终态：划分完成
    for (let i = 0; i < 40; i++) {
      if (await page.getByText('划分完成').isVisible()) break
      await step.click()
    }
    await expect(page.getByText('划分完成')).toBeVisible()
  })

  test('移动端视口：门扉与导航可用（竖屏布局不塌）', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.addInitScript(() => sessionStorage.setItem('dai.entered', '1'))
    await page.goto('/?space=tech')

    await expect(page.getByRole('heading', { level: 1 })).toContainText('楼下的代码很长')
    await expect(page.locator('#projects')).toBeVisible()
    await page.getByRole('tab', { name: '感悟' }).click()
    await expect(page.locator('#essays')).toBeVisible()
  })
})
