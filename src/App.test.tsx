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
  onSkip?: (channel: ChannelId) => void
  onLift?: (receipt?: GuestReceipt | null) => void
  onDone?: () => void
  onBackToPortal?: () => void
}

vi.mock('./components/Portal', () => ({
  default: ({ onSelect, onSkip }: MockProps) => (
    <div data-testid="portal-mock">
      <button type="button" onClick={() => onSelect?.('tech')}>mock-选技术</button>
      <button type="button" onClick={() => onSelect?.('life')}>mock-选生活</button>
      <button type="button" onClick={() => onSkip?.('study')}>mock-跳过到学习</button>
    </div>
  ),
}))

vi.mock('./components/Gate', () => ({
  default: ({ onLift, onDone, onBackToPortal }: MockProps) => (
    <div data-testid="gate-mock">
      <button type="button" onClick={() => { onLift?.(RECEIPT); onDone?.() }}>mock-带凭证进入</button>
      <button type="button" onClick={() => { onLift?.(null); onDone?.() }}>mock-无凭证进入</button>
      {onBackToPortal && <button type="button" onClick={onBackToPortal}>mock-回门扉</button>}
    </div>
  ),
}))

vi.mock('./components/LifeGate', () => ({
  default: ({ onLift, onDone, onBackToPortal }: MockProps) => (
    <div data-testid="lifegate-mock">
      <button type="button" onClick={() => { onLift?.(); onDone?.() }}>mock-进入</button>
      {onBackToPortal && <button type="button" onClick={onBackToPortal}>mock-回门扉</button>}
    </div>
  ),
}))

vi.mock('./components/StudyGate', () => ({
  default: ({ onLift, onDone, onBackToPortal }: MockProps) => (
    <div data-testid="studygate-mock">
      <button type="button" onClick={() => { onLift?.(); onDone?.() }}>mock-进入</button>
      {onBackToPortal && <button type="button" onClick={onBackToPortal}>mock-回门扉</button>}
    </div>
  ),
}))

vi.mock('./components/ThoughtsGate', () => ({
  default: ({ onLift, onDone, onBackToPortal }: MockProps) => (
    <div data-testid="thoughtsgate-mock">
      <button type="button" onClick={() => { onLift?.(); onDone?.() }}>mock-进入</button>
      {onBackToPortal && <button type="button" onClick={onBackToPortal}>mock-回门扉</button>}
    </div>
  ),
}))

const site = () => document.querySelector('.site')
const tab = (label: string) => screen.getByRole('tab', { name: label })

describe('App：四频道门户状态机', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.replaceState(null, '', window.location.pathname)
  })
  afterEach(cleanup)

  it('首次访问：门扉在场，主页被 hold', () => {
    render(<App />)
    expect(screen.getByTestId('portal-mock')).toBeInTheDocument()
    expect(site()).toHaveAttribute('data-intro', 'hold')
    expect(site()?.hasAttribute('inert')).toBe(true)
  })

  it('门扉选「技术」→ 技术门 → 带凭证进入：记账凭证，页脚回连', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'mock-选技术' }))

    // 技术门登场，频道与 URL 已记账
    expect(screen.getByTestId('gate-mock')).toBeInTheDocument()
    expect(sessionStorage.getItem('dai.channel')).toBe('tech')
    expect(window.location.search).toContain('space=tech')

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

  it('门扉选「生活」→ 生活门 → 无凭证式进入：不记凭证，URL 同步，生活频道生效', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'mock-选生活' }))

    expect(screen.getByTestId('lifegate-mock')).toBeInTheDocument()
    expect(window.location.search).toContain('space=life')

    fireEvent.click(screen.getByRole('button', { name: 'mock-进入' }))
    await waitFor(() => expect(screen.queryByTestId('lifegate-mock')).toBeNull())

    expect(sessionStorage.getItem('dai.entered')).toBe('1')
    expect(sessionStorage.getItem('dai.receipt')).toBeNull()
    expect(tab('生活')).toHaveAttribute('aria-selected', 'true')
  })

  it('门扉跳过：直接进入，门从未出现', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'mock-跳过到学习' }))

    await waitFor(() => expect(screen.queryByTestId('portal-mock')).toBeNull())
    expect(screen.queryByTestId('studygate-mock')).toBeNull()
    expect(sessionStorage.getItem('dai.entered')).toBe('1')
    expect(sessionStorage.getItem('dai.channel')).toBe('study')
    expect(tab('学习')).toHaveAttribute('aria-selected', 'true')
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
    expect(tab('感悟')).toHaveAttribute('aria-selected', 'true')
    // 感悟频道的章节锚点
    expect(screen.getByRole('link', { name: '札记' })).toHaveAttribute('href', '#essays')
  })

  it('非法 space 参数回落到有效 sessionStorage 频道；两者都无效时回落技术', () => {
    sessionStorage.setItem('dai.channel', 'life')
    window.history.replaceState(null, '', '?space=unknown')
    const first = render(<App />)
    expect(tab('生活')).toHaveAttribute('aria-selected', 'true')
    first.unmount()

    sessionStorage.setItem('dai.channel', 'broken')
    render(<App />)
    expect(tab('技术')).toHaveAttribute('aria-selected', 'true')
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

  it('门里的「切换入口」：回到门扉', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'mock-选技术' }))
    fireEvent.click(screen.getByRole('button', { name: 'mock-回门扉' }))
    expect(screen.getByTestId('portal-mock')).toBeInTheDocument()
    expect(screen.queryByTestId('gate-mock')).toBeNull()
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
    fireEvent.click(tab('生活'))
    expect(sessionStorage.getItem('dai.channel')).toBe('life')
    expect(window.location.search).toContain('space=life')
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
    expect(tab('生活')).toHaveAttribute('aria-selected', 'true')
    expect(site()).not.toHaveAttribute('inert') // 互切不打扰阅读
  })

  it('频道切换同步替换 space，保留其余 URL 参数', () => {
    sessionStorage.setItem('dai.entered', '1')
    window.history.replaceState(null, '', '/?campaign=spring&space=tech#projects')
    render(<App />)

    fireEvent.click(tab('感悟'))
    expect(window.location.search).toBe('?campaign=spring&space=thoughts')
    expect(window.location.hash).toBe('#projects')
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
