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
      const label = { life: '生活', study: '学习', thoughts: '感悟', tech: '技术' }[space]
      // 频道互切是按钮组 + aria-current，不是 tablist / aria-selected
      await expect(page.getByRole('button', { name: label })).toHaveAttribute('aria-current', 'page')
    })
  }

  test('生活：筛选切片 + 放大层 Esc 关闭', async ({ page }) => {
    await gotoSpace(page, 'life')
    const cards = page.locator('.moment')
    // LifeView 是 lazy chunk：先等第一批切片挂上，再数（否则读到的是加载占位）
    await expect(cards.first()).toBeVisible()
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

  test('学习：笔记是 APG 手风琴，展开互斥且正文留在 DOM', async ({ page }) => {
    await gotoSpace(page, 'study')
    // 正文面板是触发器的兄弟位，断言从 .note 上取
    const notes = page.locator('.note')
    const triggers = page.locator('.note__trigger')

    // 默认第一条展开：触发器挂在 h3 上，aria-expanded 与 aria-controls 成对
    await expect(page.locator('.note--open')).toHaveCount(1)
    const firstTrigger = triggers.first()
    await expect(firstTrigger).toHaveAttribute('aria-expanded', 'true')
    const panelId = await firstTrigger.getAttribute('aria-controls')
    expect(panelId).toBeTruthy()
    await expect(page.locator(`#${panelId}`)).toHaveClass(/note__body/)

    await triggers.nth(1).click()
    await expect(page.locator('.note--open')).toHaveCount(1)
    await expect(notes.nth(1).locator('.note__body')).toBeVisible()
    // 收起只是挂 hidden="until-found"：正文不离开 DOM，页内查找仍能命中
    await expect(notes.first().locator('.note__body')).toHaveAttribute('hidden', 'until-found')
    // 浏览器按 content-visibility 收起（不是 display:none），所以页内查找还能找到它
    const collapsed = await notes.first().locator('.note__body').evaluate((el) => ({
      display: getComputedStyle(el).display,
      contentVisibility: getComputedStyle(el).contentVisibility,
      height: el.getBoundingClientRect().height,
    }))
    expect(collapsed.contentVisibility).toBe('hidden')
    expect(collapsed.display).not.toBe('none')
    // 收起的正文不占高度，卡片高度与「从没展开过」一致
    expect(collapsed.height).toBe(0)
    await expect(notes.first().locator('.note__trigger')).toHaveAttribute('aria-expanded', 'false')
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
    await expect(second.getByRole('button')).toHaveAttribute('aria-expanded', 'true')
    // 收起的那篇正文仍在 DOM 里，只是 hidden="until-found"
    await expect(page.locator('.essay').first().locator('.essay__full')).toHaveAttribute(
      'hidden',
      'until-found',
    )
  })


  test('技术：头像本人登录入口的桌面位置与键盘契约', async ({ page }) => {
    await gotoSpace(page, 'tech')
    const trigger = page.getByRole('button', { name: '打开本人登录入口' })
    await expect(trigger).toBeVisible()
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const entry = page.locator('#owner-login-entry')
    const loginLink = page.getByRole('link', { name: '本人登录' })
    await expect(entry).toBeVisible()
    await expect(loginLink).toHaveAttribute('href', '/?admin=1')

    // 桌面端弹层在头像上方；DOM/axe 测不到这个真实几何关系。
    const triggerBox = await trigger.boundingBox()
    const entryBox = await entry.boundingBox()
    expect(triggerBox).toBeTruthy()
    expect(entryBox).toBeTruthy()
    expect(entryBox!.y + entryBox!.height).toBeLessThan(triggerBox!.y)
    expect(triggerBox!.y - (entryBox!.y + entryBox!.height)).toBeGreaterThanOrEqual(8)

    // Tab 应自然进入链接；Esc 关闭后焦点归还触发器。
    await page.keyboard.press('Tab')
    await expect(loginLink).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(entry).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  test('技术：移动端头像登录弹层在头像下方且不溢出视口', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await gotoSpace(page, 'tech')
    const trigger = page.getByRole('button', { name: '打开本人登录入口' })
    await trigger.click()

    const entry = page.locator('#owner-login-entry')
    await expect(entry).toBeVisible()
    const portraitBox = await page.locator('.hero__portrait').boundingBox()
    const entryBox = await entry.boundingBox()
    expect(portraitBox).toBeTruthy()
    expect(entryBox).toBeTruthy()
    expect(entryBox!.y).toBeGreaterThanOrEqual(portraitBox!.y + portraitBox!.height + 6)
    expect(entryBox!.x).toBeGreaterThanOrEqual(0)
    expect(entryBox!.x + entryBox!.width).toBeLessThanOrEqual(390)

    await page.mouse.click(340, 700)
    await expect(entry).toBeHidden()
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
    await page.getByRole('button', { name: '感悟' }).click()
    await expect(page.locator('#essays')).toBeVisible()
  })
})

/**
 * 触屏命中区：pointer: coarse 时演示控件与小按钮抬到 44px（桌面视觉不变，全靠 CSS 媒体查询）。
 * 打开触摸模拟后 Chromium 会把主指针报成 coarse，正好用来验证这条规则真的生效。
 */
test.describe('触屏：小按钮命中区', () => {
  test.use({ hasTouch: true })

  test('演示控件与导航入口不小于 44px', async ({ page }) => {
    await gotoSpace(page, 'tech')
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)

    // 导航「门扉」桌面端 36px 高
    const portal = await page.getByRole('button', { name: '门扉', exact: true }).boundingBox()
    expect(portal?.height ?? 0).toBeGreaterThanOrEqual(44)

    await page.getByRole('button', { name: /试玩四路竞速|返回截图/ }).click()
    const demoBtn = page.locator('.demo--qt .demo__mini-btn').first()
    await expect(demoBtn).toBeVisible()
    const box = await demoBtn.boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  })
})
