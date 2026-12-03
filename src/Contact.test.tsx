import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import Contact from './components/Contact'
import type { GuestReceipt } from './components/chain'

/**
 * 联系板块的行为测试：复制邮箱的两条路径、
 * 页脚的访客区块凭证展示、重看开场回调。
 */

// 没开 vitest globals 时 RTL 不会自动注册 afterEach，手动清理
afterEach(cleanup)

const EMAIL = 'd2025440304@gmail.com'

const receipt: GuestReceipt = {
  index: 4,
  hash: `0000abcdef${'f'.repeat(54)}`,
  nonce: 12345,
  miner: 'a1b2',
  bits: 16,
}

/** 给 navigator 装一个可控的 clipboard（jsdom 没有） */
function mockClipboard(impl: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn(impl) },
    configurable: true,
  })
}

const deleteClipboard = () => Reflect.deleteProperty(navigator, 'clipboard')

describe('Contact：静态渲染', () => {
  beforeEach(deleteClipboard)

  it('渲染邮箱、三个操作入口和页脚版权', () => {
    render(<Contact receipt={null} onReplay={() => {}} />)

    expect(screen.getByText(EMAIL)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '写邮件' })).toHaveAttribute('href', `mailto:${EMAIL}`)
    expect(screen.getByRole('link', { name: 'GitHub @d2025440304-ops' })).toHaveAttribute(
      'href',
      'https://github.com/d2025440304-ops',
    )
    expect(document.querySelector('.contact__copy')?.textContent).toContain('©')
    expect(document.querySelector('.contact__copy')?.textContent).toContain('本站源码在 GitHub')
  })

  it('没有凭证时页脚不渲染凭证，但保留重看入口', () => {
    render(<Contact receipt={null} onReplay={() => {}} />)
    expect(document.querySelector('.contact__receipt')).toBeNull()
    expect(screen.getByRole('button', { name: '重看开场' })).toBeInTheDocument()
  })

  it('有凭证时展示区块号、前导零、矿工 id，展开能读到完整哈希', () => {
    render(<Contact receipt={receipt} onReplay={() => {}} />)
    const el = document.querySelector('.contact__receipt')
    expect(el).not.toBeNull()
    expect(el?.tagName).toBe('DETAILS')
    expect(el?.textContent).toContain('#4')
    expect(el?.textContent).toContain('0000') // 前导零单独包了一层
    expect(el?.textContent).toContain('abcdef')
    expect(el?.textContent).toContain('miner a1b2')
    // 完整数据在 DOM 里（触屏没有 hover，不能只塞 title）：默认折叠，点开就能读
    const summary = el?.querySelector('summary')
    expect(summary).not.toBeNull()
    expect(summary?.textContent).not.toContain(receipt.hash)
    const full = el?.querySelector('.contact__receipt-full')
    expect(full?.textContent).toContain(receipt.hash)
    expect(full?.textContent).toContain('12,345')
    expect(el?.getAttribute('title')).toBeNull()
  })

  it('凭证只在技术频道展示：生活频道不回连挖矿记录', () => {
    render(<Contact channel="life" receipt={receipt} onReplay={() => {}} />)
    expect(document.querySelector('.contact__receipt')).toBeNull()
    // 但邮箱与重看入口不受影响
    expect(screen.getByText(EMAIL)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '重看开场' })).toBeInTheDocument()
  })

  it('导语随频道切换（生活频道讲胶片）', () => {
    render(<Contact channel="life" receipt={null} onReplay={() => {}} />)
    expect(document.querySelector('.contact__lede')?.textContent).toContain('胶片')
  })

  it('传了 onOpenPortal 时渲染「切换门扉」并回调', () => {
    const onOpenPortal = vi.fn()
    render(<Contact receipt={null} onReplay={() => {}} onOpenPortal={onOpenPortal} />)
    fireEvent.click(screen.getByRole('button', { name: '切换门扉' }))
    expect(onOpenPortal).toHaveBeenCalledOnce()
  })

  it('点「重看开场」触发 onReplay', () => {
    const onReplay = vi.fn()
    render(<Contact receipt={null} onReplay={onReplay} />)
    fireEvent.click(screen.getByRole('button', { name: '重看开场' }))
    expect(onReplay).toHaveBeenCalledOnce()
  })
})

describe('Contact：复制邮箱', () => {
  beforeEach(() => {
    deleteClipboard()
  })

  afterEach(() => {
    deleteClipboard()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('Clipboard API 可用时：写入邮箱并显示「已复制邮箱」', async () => {
    let written: string | null = null
    mockClipboard(async (t) => {
      written = t
    })
    vi.useFakeTimers()

    render(<Contact receipt={null} onReplay={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '复制邮箱' }))

    await act(async () => {}) // flush 异步 handler
    expect(written).toBe(EMAIL)
    expect(screen.getByRole('button', { name: '已复制邮箱' })).toBeInTheDocument()

    // 2.2 秒后按钮文案恢复
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2200)
    })
    expect(screen.getByRole('button', { name: '复制邮箱' })).toBeInTheDocument()
  })

  it('Clipboard 不可用时：降级到 execCommand，同样显示已复制', async () => {
    // 不定义 navigator.clipboard，直接走降级路径
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn(() => true),
      configurable: true,
    })

    render(<Contact receipt={null} onReplay={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '复制邮箱' }))

    await act(async () => {})
    expect(document.execCommand).toHaveBeenCalledWith('copy')
    expect(screen.getByRole('button', { name: '已复制邮箱' })).toBeInTheDocument()
    // 降级用的临时 textarea 已从文档里移除
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('两条路径都失败时：按钮保持原样，状态节点如实说「复制失败」', async () => {
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn(() => false),
      configurable: true,
    })

    render(<Contact receipt={null} onReplay={() => {}} />)
    const status = screen.getByRole('status')
    fireEvent.click(screen.getByRole('button', { name: '复制邮箱' }))

    await act(async () => {})
    expect(document.execCommand).toHaveBeenCalledWith('copy')
    expect(screen.getByRole('button', { name: '复制邮箱' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '已复制邮箱' })).toBeNull()
    // 不再沉默：失败也有人话，且说的是「手动选择」而不是「已复制」
    expect(status).toHaveTextContent('复制失败，请手动选择邮箱地址')
  })

  it('复制结果由独立 status 节点播报，按钮自身不带 aria-live', async () => {
    mockClipboard(async () => {})
    render(<Contact receipt={null} onReplay={() => {}} />)

    const button = screen.getByRole('button', { name: '复制邮箱' })
    expect(button).not.toHaveAttribute('aria-live')

    fireEvent.click(button)
    await act(async () => {})
    expect(screen.getByRole('status')).toHaveTextContent('邮箱已复制')
  })
})
