import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from './App'
import type { ChannelId } from './data/channels'
import type { GuestReceipt } from './components/chain'

/**
 * App 的入场状态机测试（四频道门户版）。
 * Portal 和四个开场门（Canvas / rAF 重依赖）各有职责，这里全部 mock 成按钮，
 * 专注验证 App 自己的编排：portal → gate → lifting → done 的流转、
 * sessionStorage / URL 的记账与损坏数据兜底、频道互切与门扉回跳。
 */

const RECEIPT: GuestReceipt = vi.hoisted(() => ({
  index: 4,
  hash: `000abc${'f'.repeat(57)}`,
  nonce: 777,
  miner: 'dead',
  bits: 12,
}))

/** 五个重动画组件共用的 mock props 形状 */
type MockProps = {
  onSelect?: (channel: ChannelId) => void
  onLift?: (receipt?: GuestReceipt | null) => void
  onDone?: () => void
  onBackToPortal?: () => void
  suspended?: boolean
}

vi.mock('./components/Portal', () => ({
  default: ({ onSelect }: MockProps) => (
    <div data-testid="portal-mock">
      <button type="button" onClick={() => onSelect?.('tech')}>mock-选技术</button>
      <button type="button" onClick={() => onSelect?.('life')}>mock-选生活</button>
      <button type="button" onClick={() => onSelect?.('study')}>mock-跳过到学习</button>
    </div>
  ),
}))

vi.mock('./components/Gate', () => ({
  default: ({ onLift, onDone, onBackToPortal, suspended }: MockProps) => (
    <div data-testid="gate-mock" inert={suspended}>
      <button type="button" onClick={() => { onLift?.(RECEIPT); onDone?.() }}>mock-带凭证进入</button>
      <button type="button" onClick={() => { onLift?.(null); onDone?.() }}>mock-无凭证进入</button>
      {onBackToPortal && <button type="button" onClick={onBackToPortal}>mock-回门扉</button>}
    </div>
  ),
}))

const site = () => document.querySelector('.site')
/** 导航里的频道按钮：当前频道用 aria-current="page" 标出 */
const channelBtn = (label: string) => screen.getByRole('button', { name: label })

describe('App：四频道门户状态机', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.replaceState(null, '', window.location.pathname)
  })
  afterEach(cleanup)

  it('首次访问：技术区块门在场，主页被 hold', () => {
    render(<App />)
    expect(screen.getByTestId('gate-mock')).toBeInTheDocument()
    expect(site()).toHaveAttribute('data-intro', 'hold')
    expect(site()?.hasAttribute('inert')).toBe(true)
  })

  it('首次技术门 → 带凭证进入：记账凭证，页脚回连', async () => {
    render(<App />)

    expect(screen.getByTestId('gate-mock')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'mock-带凭证进入' }))
    await waitFor(() => expect(screen.queryByTestId('gate-mock')).toBeNull())

    expect(sessionStorage.getItem('dai.entered')).toBe('1')
    expect(JSON.parse(sessionStorage.getItem('dai.receipt') ?? 'null')).toEqual(RECEIPT)
    expect(site()).not.toHaveAttribute('data-intro')
    expect(site()?.hasAttribute('inert')).toBe(false)

    // 页脚回连本次挖出的区块（仅技术频道展示凭证）
    const receipt = document.querySelector('.contact__receipt')
    expect(receipt?.textContent).toContain('#4')
    expect(receipt?.textContent).toContain('miner dead')
  })

  it('索引层选「生活」：不播放频道门，URL 同步，生活频道生效', async () => {
    sessionStorage.setItem('dai.entered', '1')
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '切换门扉' }))
    fireEvent.click(screen.getByRole('button', { name: 'mock-选生活' }))

    await waitFor(() => expect(screen.queryByTestId('portal-mock')).toBeNull())
    expect(screen.queryByTestId('lifegate-mock')).toBeNull()
    expect(window.location.search).toContain('space=life')
    expect(sessionStorage.getItem('dai.receipt')).toBeNull()
    expect(channelBtn('生活')).toHaveAttribute('aria-current', 'page')
  })

  it('索引层跳过：直接进入目标频道，频道门不再出现', async () => {
    sessionStorage.setItem('dai.entered', '1')
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '切换门扉' }))
    fireEvent.click(screen.getByRole('button', { name: 'mock-跳过到学习' }))

    await waitFor(() => expect(screen.queryByTestId('portal-mock')).toBeNull())
    expect(screen.queryByTestId('studygate-mock')).toBeNull()
    expect(sessionStorage.getItem('dai.channel')).toBe('study')
    expect(channelBtn('学习')).toHaveAttribute('aria-current', 'page')
  })

  it('同一标签页再次打开：不重播门扉，直接频道空间', () => {
    sessionStorage.setItem('dai.entered', '1')
    render(<App />)
    expect(screen.queryByTestId('portal-mock')).toBeNull()
    expect(screen.queryByTestId('gate-mock')).toBeNull()
    expect(site()).not.toHaveAttribute('inert')
  })

  it('URL 的 space 参数决定初始频道', () => {
    window.history.replaceState(null, '', '?space=thoughts')
    render(<App />)
    expect(channelBtn('感悟')).toHaveAttribute('aria-current', 'page')
    // 感悟频道的章节锚点
    expect(screen.getByRole('link', { name: '札记' })).toHaveAttribute('href', '#essays')
  })

  it('?space= 深链直达：跳过开场进入对应频道，并记为已入场', () => {
    window.history.replaceState(null, '', '?space=study')
    render(<App />)
    expect(screen.queryByTestId('gate-mock')).toBeNull()
    expect(channelBtn('学习')).toHaveAttribute('aria-current', 'page')
    // 直达也算已入场：刷新或再次到访不再被开场拦截
    expect(sessionStorage.getItem('dai.entered')).toBe('1')
  })

  it('非法 space 参数不直达：仍播放开场', () => {
    window.history.replaceState(null, '', '?space=nonsense')
    render(<App />)
    expect(screen.getByTestId('gate-mock')).toBeInTheDocument()
  })

  it('重看开场：当前频道（技术）的门回归，主页重新 hold 并回到顶部', () => {
    sessionStorage.setItem('dai.entered', '1')
    render(<App />)

    const scrollTo = vi.spyOn(window, 'scrollTo')
    fireEvent.click(screen.getByRole('button', { name: '重看开场' }))
    expect(screen.getByTestId('gate-mock')).toBeInTheDocument()
    expect(site()).toHaveAttribute('data-intro', 'hold')
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
  })

  it('门里的「切换入口」：索引层盖在区块门上方', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'mock-回门扉' }))
    expect(screen.getByTestId('portal-mock')).toBeInTheDocument()
    expect(screen.getByTestId('gate-mock')).toHaveAttribute('inert')
  })

  it('页脚「切换门扉」：门扉回归', () => {
    sessionStorage.setItem('dai.entered', '1')
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '切换门扉' }))
    expect(screen.getByTestId('portal-mock')).toBeInTheDocument()
    expect(site()).toHaveAttribute('data-intro', 'hold')
  })

  it('导航互切频道：记账 channel、同步 URL、回到顶部', () => {
    sessionStorage.setItem('dai.entered', '1')
    render(<App />)

    const scrollTo = vi.spyOn(window, 'scrollTo')
    fireEvent.click(channelBtn('生活'))
    expect(sessionStorage.getItem('dai.channel')).toBe('life')
    expect(window.location.search).toContain('space=life')
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
    expect(channelBtn('生活')).toHaveAttribute('aria-current', 'page')
    expect(site()).not.toHaveAttribute('inert') // 互切不打扰阅读
  })

  it('sessionStorage 里的凭证损坏（非 JSON）：丢弃，页脚不渲染', () => {
    sessionStorage.setItem('dai.entered', '1')
    sessionStorage.setItem('dai.receipt', 'not-json{{{')
    render(<App />)
    expect(document.querySelector('.contact__receipt')).toBeNull()
  })

  it('sessionStorage 里的凭证字段不全：同样丢弃', () => {
    sessionStorage.setItem('dai.entered', '1')
    sessionStorage.setItem('dai.receipt', JSON.stringify({ index: 4, hash: '0'.repeat(64) }))
    render(<App />)
    expect(document.querySelector('.contact__receipt')).toBeNull()
  })
})
