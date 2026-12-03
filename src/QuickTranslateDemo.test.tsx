import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import QuickTranslateDemo from './components/QuickTranslateDemo'

/**
 * 四路竞速演示的机制测试（还原 QuickTrans_macOS 的核心逻辑）：
 *   - 并发竞速：先到先得，其余端点取消
 *   - 端点故障 → 60s 冷却，竞速时自动跳过
 *   - 全部不可用时的兜底文案与恢复队列
 * 用假时钟 + 假 Date.now 驱动端点的模拟延迟（95–355ms 随机，
 * 假时钟按到期顺序触发，最先到期的端点胜出，与真实竞速语义一致）。
 */

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
})
afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

const epNames = () =>
  [...document.querySelectorAll('.qt__ep-name')].map((el) => el.textContent)
const epStates = () =>
  [...document.querySelectorAll('.qt__ep-state')].map((el) => el.textContent)
const output = () => document.querySelector('.qt__output')?.textContent

/** 跑完一场竞速（所有延迟定时器到期） */
const finishRace = () =>
  act(() => {
    vi.advanceTimersByTime(1000)
  })

describe('QuickTranslateDemo：竞速', () => {
  it('初始态：四端点待命，预设输入与译文就绪', () => {
    render(<QuickTranslateDemo />)
    expect(epNames()).toEqual(['LDFY', 'Google', 'Google Mobile', 'MyMemory'])
    expect(epStates().every((s) => s === '待命')).toBe(true)
    // 第一个预设例句处于选中态，译文已就位
    expect(screen.getByRole('button', { name: 'QuickTranslate' })).toHaveClass('demo__chip--active')
    expect(output()).toBe('快速翻译')
  })

  it('点「立即翻译」：四路同时请求，最快者胜出、其余取消', () => {
    render(<QuickTranslateDemo />)
    fireEvent.click(screen.getByRole('button', { name: '立即翻译' }))

    // 开跑瞬间四路都在请求中
    expect(epStates().every((s) => s === '请求中')).toBe(true)

    finishRace()
    const states = epStates()
    const winners = states.filter((s) => s?.endsWith('ms 胜出'))
    expect(winners).toHaveLength(1)
    // 其余三路全部被取消（先到先得，竞速语义）
    expect(states.filter((s) => s === '已取消')).toHaveLength(3)
    // 译文来自预设词典
    expect(output()).toBe('快速翻译')
    // 胜出读数展示在译文框
    expect(document.querySelector('.qt__winner')?.textContent).toMatch(/ms$/)
  })

  it('换方向：当前按钮写的是「English → 中文」，点它切换后输入输出对调', () => {
    render(<QuickTranslateDemo />)
    fireEvent.click(screen.getByRole('button', { name: 'English → 中文' }))
    finishRace()

    expect(output()).toBe('QuickTranslate')
    expect(screen.getByRole('button', { name: '中文 → English' })).toBeInTheDocument()
  })

  it('预设例句可切换并触发新一场竞速', () => {
    render(<QuickTranslateDemo />)
    fireEvent.click(screen.getByRole('button', { name: 'Zero-allocation SHA-256' }))
    finishRace()
    expect(output()).toBe('零分配 SHA-256 哈希')
  })

  it('自由输入：无预设词条时给出本地演示译文', () => {
    render(<QuickTranslateDemo />)
    const textarea = screen.getByPlaceholderText(/输入任意短句/)
    fireEvent.change(textarea, { target: { value: 'some custom sentence' } })
    fireEvent.click(screen.getByRole('button', { name: '立即翻译' }))
    finishRace()
    expect(output()).toContain('本地演示译文')
  })
})

describe('QuickTranslateDemo：故障与冷却', () => {
  it('模拟故障：先标记不冷却，下一次请求失败后才进入 60s 冷却', () => {
    render(<QuickTranslateDemo />)

    // 手动置一个端点故障：此时只是标记，不能立刻进入冷却
    const ep = screen.getAllByRole('button', { name: '模拟故障' })[0]
    fireEvent.click(ep)
    expect(ep.textContent).toBe('已设故障')
    expect(epStates()[0]).toBe('待命')
    expect(document.querySelector('.qt__ep--cooldown')).toBeNull()

    // 下一次竞速它会真实请求并失败，而不是被当成已冷却直接跳过
    fireEvent.click(screen.getByRole('button', { name: '立即翻译' }))
    expect(epStates()[0]).toBe('请求中')
    finishRace()
    expect(document.querySelector('.qt__ep--failed')).not.toBeNull()
    expect(epStates()[0]).toMatch(/^冷却 \d+s$/)
    // 失败端点不能先被取消、之后又变成失败：两个状态互斥
    expect(epStates()[0]).not.toBe('已取消')
    expect(epStates().slice(1).filter((s) => s === '已取消')).toHaveLength(2)

    // 恢复队列
    fireEvent.click(screen.getByRole('button', { name: '恢复队列' }))
    expect(epStates().every((s) => s === '待命')).toBe(true)
    expect(screen.getAllByRole('button', { name: '模拟故障' })).toHaveLength(4)
  })

  it('再次点击「已设故障」可解除标记；未请求前不会产生冷却', () => {
    render(<QuickTranslateDemo />)
    fireEvent.click(screen.getAllByRole('button', { name: '模拟故障' })[0])
    expect(screen.getByRole('button', { name: '恢复队列' })).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: '已设故障' })[0])
    expect(epStates()[0]).toBe('待命')
    expect(screen.queryByRole('button', { name: '恢复队列' })).toBeNull()
    expect(document.querySelector('.qt__ep--cooldown')).toBeNull()
  })

  it('冷却到期后（未竞速）回落到「待命」，不再停在「冷却跳过」', () => {
    render(<QuickTranslateDemo />)

    fireEvent.click(screen.getAllByRole('button', { name: '模拟故障' })[0])
    fireEvent.click(screen.getByRole('button', { name: '立即翻译' }))
    finishRace()
    expect(epStates()[0]).toMatch(/^冷却 \d+s$/)

    // 快进 61s：冷却到期 + 至少一次 500ms 倒计时刷新，期间不发起新竞速
    act(() => {
      vi.advanceTimersByTime(61_000)
    })

    // 第一个端点保留「请求失败」的最后一次结果，但不再停留在冷却倒计时
    expect(epStates()[0]).toBe('请求失败')
    expect(epStates().filter((s) => /^冷却 /.test(s ?? ''))).toHaveLength(0)
  })

  it('全部端点故障：给出兜底提示，不出译文', () => {
    render(<QuickTranslateDemo />)
    for (const btn of screen.getAllByRole('button', { name: '模拟故障' })) {
      fireEvent.click(btn)
    }
    fireEvent.click(screen.getByRole('button', { name: '立即翻译' }))
    finishRace()
    expect(output()).toBe('所有端点均处于故障或冷却中，请恢复队列后重试')
    // 胜出读数清空
    expect(document.querySelector('.qt__winner')).toBeNull()
  })

  it('复制译文：写入剪贴板并短暂提示「已复制」', async () => {
    const written: string[] = []
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(async (t: string) => void written.push(t)) },
      configurable: true,
    })
    render(<QuickTranslateDemo />)
    const copy = screen.getByRole('button', { name: '复制' })
    fireEvent.click(copy)
    await act(async () => {})
    expect(written).toEqual(['快速翻译'])
    expect(screen.getByRole('button', { name: '已复制' })).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(1800)
    })
    expect(screen.getByRole('button', { name: '复制' })).toBeInTheDocument()
    Reflect.deleteProperty(navigator, 'clipboard')
  })

  it('剪贴板不可用且降级也失败时，不谎报「已复制」', async () => {
    Reflect.deleteProperty(navigator, 'clipboard')
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn(() => false),
      configurable: true,
    })

    render(<QuickTranslateDemo />)
    fireEvent.click(screen.getByRole('button', { name: '复制' }))
    await act(async () => {})

    expect(screen.queryByRole('button', { name: '已复制' })).toBeNull()
    expect(screen.getByRole('button', { name: '复制' })).toBeInTheDocument()
    Reflect.deleteProperty(document, 'execCommand')
  })
})
