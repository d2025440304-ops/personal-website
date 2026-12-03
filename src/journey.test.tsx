import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from './App'
import { buildHistory, meetsTarget, minerHeader, visitorInput } from './components/chain'
import { sha256, toHex } from './components/sha256'
import { makeMediaQuery } from './test/match-media'

/**
 * 全链路旅程测试：不 mock 任何子组件，真实 Gate（减弱动效路径）→ 主页 → 频道互切
 * → 重看技术门 → 唤出索引层选频道，一次性验证跨层组件的编排契约。
 * 减弱动效让区块门同步定格，jsdom 里即可完整走通整条用户旅程。
 */

const portal = () => screen.getByRole('dialog', { name: '频道索引' })
/** React.lazy 的频道 chunk 是真实动态 import；等模块落地后再断言章节锚点 */
const settleLazyViews = async () => {
  await act(async () => {
    await vi.dynamicImportSettled()
  })
}
const CARD_ORDER = ['生活', '学习', '技术', '感悟'] as const
/** 索引层每行是真按钮；按行内标签精确定位，避开「直接进入生活」与描述里的同名文字 */
const card = (label: (typeof CARD_ORDER)[number]) => {
  const hit = within(document.querySelector('.portal__list') as HTMLElement)
    .getAllByRole('button')
    .find((b) => b.querySelector('.portal__label')?.textContent === label)
  if (!hit) throw new Error(`找不到「${label}」这一行`)
  return hit
}

beforeEach(() => {
  sessionStorage.clear()
  window.history.replaceState(null, '', window.location.pathname)
  // 减弱动效命中：开场动画同步定格，jsdom 无 Canvas 也能走完整条流程
  window.matchMedia = (query: string) => makeMediaQuery(query.includes('prefers-reduced-motion'), query)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})

afterEach(() => {
  vi.useRealTimers()
  window.matchMedia = (query: string) => makeMediaQuery(false, query)
  cleanup()
})

describe('用户全链路旅程（真实组件，无 mock）', () => {
  it('首访技术门 → 挖矿出块 → 进入主页 → 凭证回连 → 换频道 → 重看技术门 → 索引层选学习', async () => {
    render(<App />)

    // ── 1. 首访：区块门在场（不再是四选一门扉），主页被 hold ──
    expect(screen.getByRole('dialog', { name: '入场动画' })).toBeInTheDocument()
    const site = document.querySelector('.site')
    expect(site).toHaveAttribute('data-intro', 'hold')

    // 减弱动效下同步定格：进入按钮就位
    const enter = screen.getByRole('button', { name: '进入主页' })

    // ── 2. 进入主页：凭证记账 ──
    fireEvent.click(enter)
    expect(sessionStorage.getItem('dai.entered')).toBe('1')

    act(() => {
      vi.advanceTimersByTime(1100) // 幕布过渡 LIFT_MS
    })
    await act(async () => {})
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(site).not.toHaveAttribute('data-intro')

    // 页脚凭证回连本次挖出的区块
    const receiptEl = document.querySelector('.contact__receipt')
    expect(receiptEl?.textContent).toContain('#4')
    expect(receiptEl?.textContent).toContain('miner ')

    // 凭证能用链的规则独立验证（不信任组件，重新算一遍）
    const receipt = JSON.parse(sessionStorage.getItem('dai.receipt') ?? 'null')
    expect(receipt.index).toBe(4)
    expect(receipt.bits).toBe(12)
    const tip = buildHistory()[3].hash
    const head = minerHeader(visitorInput(), tip, receipt.miner)
    const words = sha256(`${head}${receipt.nonce}`)
    expect(toHex(words)).toBe(receipt.hash)
    expect(meetsTarget(words, receipt.bits)).toBe(true)

    // ── 3. 导航切到生活频道：不打扰阅读、不重播开场 ──
    fireEvent.click(screen.getByRole('button', { name: '生活' }))
    expect(window.location.search).toContain('space=life')
    expect(sessionStorage.getItem('dai.channel')).toBe('life')
    await settleLazyViews()
    expect(document.getElementById('moments')).not.toBeNull() // LifeView 上场
    expect(screen.queryByRole('dialog')).toBeNull()

    // 生活频道不回连技术频道的挖矿凭证
    expect(document.querySelector('.contact__receipt')).toBeNull()

    // ── 4. 重看开场：播的是技术区块门（各频道开场已收敛为单一门） ──
    fireEvent.click(screen.getByRole('button', { name: '重看开场' }))
    expect(screen.getByRole('dialog', { name: '入场动画' })).toBeInTheDocument()
    expect(site).toHaveAttribute('data-intro', 'hold')

    fireEvent.click(screen.getByRole('button', { name: '进入主页' }))
    act(() => {
      vi.advanceTimersByTime(1100)
    })
    await act(async () => {})
    expect(screen.queryByRole('dialog')).toBeNull()
    await settleLazyViews()
    expect(document.getElementById('moments')).not.toBeNull() // 仍停在生活频道

    // ── 5. 唤出索引层：选学习，直达频道空间，不播任何开场 ──
    fireEvent.click(screen.getByRole('button', { name: '切换门扉' }))
    expect(portal()).toBeInTheDocument()
    expect(site).toHaveAttribute('data-intro', 'hold')

    // 索引层选频道后焦点交还正文：jsdom 的原生 rAF 不受假时间控制，捕获后手动冲一拍
    const rafCbs: FrameRequestCallback[] = []
    const origRaf = window.requestAnimationFrame
    window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      rafCbs.push(cb)
      return rafCbs.length
    }) as typeof window.requestAnimationFrame
    try {
      fireEvent.click(card('学习'))
      await act(async () => {})
      act(() => {
        for (const cb of [...rafCbs]) cb(performance.now())
        rafCbs.length = 0
      })
    } finally {
      window.requestAnimationFrame = origRaf
    }
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(window.location.search).toContain('space=study')
    await settleLazyViews()
    expect(document.getElementById('tracks')).not.toBeNull()
    expect(document.getElementById('main')).toHaveFocus()
  })

  it('索引层直接进入：不播任何开场，直达频道空间', async () => {
    sessionStorage.setItem('dai.entered', '1')
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '切换门扉' }))
    expect(portal()).toBeInTheDocument()

    // 索引层底部的「直接进入」：跟着当前焦点频道走（默认技术）
    fireEvent.click(screen.getByRole('button', { name: '直接进入技术' }))
    await act(async () => {})
    expect(screen.queryByRole('dialog', { name: '频道索引' })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sessionStorage.getItem('dai.entered')).toBe('1')
    expect(sessionStorage.getItem('dai.channel')).toBe('tech')
    expect(window.location.search).toContain('space=tech')
  })


  it('索引层压在 ready 的 Gate 上时，Enter 不被 Gate 抢走', async () => {
    render(<App />)

    // reduced-motion 下 Gate 已 ready，但还未点进入；从门内唤出索引层
    fireEvent.click(screen.getByRole('button', { name: '切换入口' }))
    expect(portal()).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: '入场动画' })).toHaveAttribute('inert')

    const studyRow = card('学习')
    // jsdom 不会自动把按钮上的 Enter keydown 转成 click；先确认事件没被 Gate preventDefault，
    // 再用 click 模拟浏览器随后会发生的默认激活。
    const notCanceled = fireEvent.keyDown(studyRow, { key: 'Enter' })
    expect(notCanceled).toBe(true)
    expect(sessionStorage.getItem('dai.entered')).toBeNull() // Gate 没有抢先 lift

    fireEvent.click(studyRow)
    await act(async () => {})
    expect(window.location.search).toContain('space=study')
    expect(screen.queryByRole('dialog', { name: '频道索引' })).toBeNull()
  })
})
