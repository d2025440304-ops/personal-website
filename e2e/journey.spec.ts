import { expect, test, type Page } from '@playwright/test'

/**
 * 真实浏览器端到端旅程（jsdom 覆盖不到的部分在这里补上）：
 *   - 首访直接播技术频道的 P2P 区块门：真实 Web Worker 挖矿（jsdom 里只能测降级路径）
 *   - 真实 Canvas 开场（打字 → 网络成形 → 竞速 → 胜者定格）
 *   - 幕布过渡、sessionStorage 持久化、页脚凭证回连
 *   - 门扉收敛为索引层：随时唤出、选行直达频道、Esc 纯关闭
 * 挖矿期望 ~2.6s + 超时降难度保底，整门 ≤ 10s；测试超时给足 45s。
 */

const GATE_TIMEOUT = 30_000

/**
 * 索引层的一行。行是普通按钮（role 由 <button> 自己给），
 * 按行内标签精确挑，避免描述文字里出现同名词时命中别的行。
 */
const row = (page: Page, label: string) =>
  page
    .locator('.portal__row')
    .filter({ has: page.locator('.portal__label', { hasText: new RegExp(`^${label}$`) }) })

/** 等待区块门走完（胜者定格 → 点进入 → 幕布收起 → 频道内容出现） */
async function passGate(page: Page, enterLabel: string, sectionId: string) {
  const enter = page.getByRole('button', { name: enterLabel })
  await enter.waitFor({ state: 'visible', timeout: GATE_TIMEOUT })
  await enter.click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.locator(`#${sectionId}`)).toBeVisible()
}

test.describe('区块门与索引层的真实浏览器旅程', () => {
  test('技术门：真实 Worker 挖矿 → 凭证 → 主页 → 频道互切', async ({ page }) => {
    await page.goto('/')

    // 首访：区块门在场，主页被 hold
    const gate = page.getByRole('dialog', { name: '入场动画' })
    await expect(gate).toBeVisible()

    // 真实 Worker 挖矿：等胜者区块定格（屏幕上出现「直接进入」旁的胜出区块）
    await expect(page.locator('.block--won')).toBeVisible({ timeout: GATE_TIMEOUT })
    await passGate(page, '进入主页', 'projects')

    // 页脚回连本次挖出的区块：#4 + miner id
    const receipt = page.locator('.contact__receipt')
    await expect(receipt).toBeVisible()
    await expect(receipt).toContainText('#4')
    await expect(receipt).toContainText('miner ')

    // sessionStorage 里的凭证满足 PoW：难度 bits 位前导 0（十六进制前 floor(bits/4) 位全零）
    const stored = await page.evaluate(() => sessionStorage.getItem('dai.receipt'))
    expect(stored).not.toBeNull()
    const parsed = JSON.parse(stored!)
    expect(parsed.index).toBe(4)
    expect(parsed.bits).toBeGreaterThanOrEqual(10)
    const zeroChars = Math.floor(parsed.bits / 4)
    expect(parsed.hash.slice(0, zeroChars)).toMatch(/^0+$/)
    expect(parsed.nonce).toBeGreaterThanOrEqual(0)
    expect(parsed.miner).toMatch(/^[0-9a-f]{4}$/)

    // 同一会话刷新：不再重播区块门
    await page.reload()
    await expect(page.locator('#projects')).toBeVisible()
    await expect(page.getByRole('dialog', { name: '入场动画' })).toBeHidden()

    // 频道互切（真实导航）：生活空间直接出现，不播任何开场
    await page.getByRole('button', { name: '生活' }).click()
    await expect(page.locator('#moments')).toBeVisible()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page).toHaveURL(/space=life/)
  })

  test('索引层：唤出 → 选行直达频道 → Esc 纯关闭 → 再选另一频道', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('dai.entered', '1'))
    await page.goto('/?space=tech')

    // 页脚唤出索引层
    await page.getByRole('button', { name: '切换门扉' }).click()
    const portal = page.getByRole('dialog', { name: '频道索引' })
    await expect(portal).toBeVisible()

    // 选学习：直达频道空间，不播开场
    await row(page, '学习').click()
    await expect(portal).toBeHidden()
    await expect(page.locator('#tracks')).toBeVisible()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page).toHaveURL(/space=study/)

    // 导航里的门扉入口：Esc 只关闭索引层，不换频道（页脚还有「切换门扉」，按精确名区分）
    await page.getByRole('button', { name: '门扉', exact: true }).click()
    await expect(portal).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(portal).toBeHidden()
    await expect(page).toHaveURL(/space=study/)
    await expect(page.getByRole('button', { name: '学习' })).toHaveAttribute('aria-current', 'page')

    // 再选感悟：URL 与内容同步切换
    await page.getByRole('button', { name: '门扉', exact: true }).click()
    await expect(portal).toBeVisible()
    await row(page, '感悟').click()
    await expect(portal).toBeHidden()
    await expect(page.locator('#essays')).toBeVisible()
    await expect(page).toHaveURL(/space=thoughts/)
  })


  test('Portal 压在 ready 的 Gate 上：行内 Enter 选择频道，不被 Gate 抢走', async ({ page }) => {
    await page.goto('/')

    // 等真实 Worker 挖完、Gate ready，再从门内唤出索引层
    await expect(page.getByRole('button', { name: '进入主页' })).toBeVisible({ timeout: GATE_TIMEOUT })
    await page.getByRole('button', { name: '切换入口' }).click()
    const portal = page.getByRole('dialog', { name: '频道索引' })
    await expect(portal).toBeVisible()
    await expect(page.getByRole('dialog', { name: '入场动画' })).toHaveAttribute('inert')

    // 真实浏览器里按钮上的 Enter 先派发 keydown；若 Gate preventDefault，后续 click 激活会被吞
    await row(page, '学习').focus()
    await page.keyboard.press('Enter')
    await expect(portal).toBeHidden()
    await expect(page.locator('#tracks')).toBeVisible()
    await expect(page).toHaveURL(/space=study/)
  })

  test('未 ready 时 Esc 只关闭索引层；Tab 不快进，Space 才快进', async ({ page }) => {
    await page.goto('/')

    // 开场仍在打字/组网时打开索引层
    await page.getByRole('button', { name: '切换入口' }).click()
    const portal = page.getByRole('dialog', { name: '频道索引' })
    await expect(portal).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(portal).toBeHidden()

    // Esc 不该被底层 Gate 当成快进；Tab 也不能误触
    await expect(page.locator('.gate__bar')).toHaveClass(/gate__wait/)
    await page.keyboard.press('Tab')
    await expect(page.locator('.gate__bar')).toHaveClass(/gate__wait/)

    // 明确的 Space 才允许快进到 ready
    await page.keyboard.press(' ')
    await expect(page.locator('.gate__bar')).toHaveClass(/gate__in/)
  })


  test('开场拉远运镜连续变化，不被 resize effect 瞬移覆盖', async ({ page }) => {
    await page.goto('/')

    const readScale = () =>
      page.locator('.world').evaluate((el) => {
        const transform = (el as HTMLElement).style.transform
        return transform.match(/scale\(([-\d.]+)\)/)?.[1] ?? null
      })
    const initial = await readScale()

    // 等 STEP_NET 的 2.6s 拉远真正开始（第一次偏离初始 1.6 倍镜头）
    let started = false
    for (let i = 0; i < 120; i++) {
      if ((await readScale()) !== initial) {
        started = true
        break
      }
      await page.waitForTimeout(50)
    }
    expect(started).toBe(true)

    // 连续运镜会在接下来约 1s 内穿过一串中间值；被瞬移覆盖时这里只有一个终点值
    const scales: string[] = []
    for (let i = 0; i < 12; i++) {
      const scale = await readScale()
      if (scale) scales.push(Number(scale).toFixed(4))
      await page.waitForTimeout(80)
    }
    expect(new Set(scales).size).toBeGreaterThanOrEqual(5)
  })


  test('页面后台化会终止挖矿 Worker，回前台立即补齐胜者', async ({ page }) => {
    // 用一个永不回包的假 Worker 把「一直挖不到」变成确定性场景；
    // 它同时记录 terminate 次数，用来断言 hidden 时真的停掉了后台哈希计算。
    await page.addInitScript(() => {
      const state = { constructed: 0, terminated: 0 }
      ;(window as unknown as { __fakeMiner: typeof state }).__fakeMiner = state
      window.Worker = class {
        onmessage: ((e: MessageEvent) => void) | null = null
        onerror: ((e: ErrorEvent) => void) | null = null
        onmessageerror: ((e: MessageEvent) => void) | null = null
        constructor() {
          state.constructed++
        }
        postMessage() {}
        terminate() {
          state.terminated++
        }
      } as unknown as typeof Worker
    })
    await page.goto('/')

    await expect(page.locator('.block--live')).toHaveCount(4, { timeout: GATE_TIMEOUT })
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __fakeMiner: { constructed: number } }).__fakeMiner.constructed))
      .toBe(1)

    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __fakeMiner: { terminated: number } }).__fakeMiner.terminated))
      .toBe(1)
    await expect(page.locator('.block--won')).toHaveCount(0)

    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect(page.locator('.block--won')).toBeVisible({ timeout: 2_000 })
  })
})
