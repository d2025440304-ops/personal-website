import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import CodePanel from './components/CodePanel'

/**
 * 三路快排演示的测试。
 * 核心不是点按钮的交互，而是从 DOM 里读出每一步的数组与 lt/i/gt，
 * 验证三路划分的区间不变量——这正是三路快排不退化到 O(N²) 的关键性质：
 *   a[0..lt-1]   全部 < key
 *   a[lt..i-1]   全部 == key（等值段，递归时跳过）
 *   a[i..gt]     未检查区（过程中始终是初始数组去掉前两段和末段后的排列）
 *   a[gt+1..n-1] 全部 > key
 * 这些不变量在任何一步被破坏，演示展示的算法就是错的。
 */

const DEFAULT_ARRAY = [4, 6, 2, 4, 7, 4, 1, 4, 3]

/** 从 DOM 读出当前步的完整状态 */
function readState() {
  const vars = [...document.querySelectorAll('.code__var')].map((el) =>
    Number(el.textContent?.split('=')[1]),
  )
  const arr = [...document.querySelectorAll('.code__cell')].map((el) =>
    Number(el.querySelector('.code__val')?.textContent),
  )
  return { lt: vars[0], i: vars[1], gt: vars[2], arr }
}

const noteText = () => document.querySelector('.code__note')?.textContent ?? ''

/** 三路划分在任意一步都必须成立的区间不变量 */
function expectInvariants(s: { lt: number; i: number; gt: number; arr: number[] }, key: number) {
  const { lt, i, gt, arr } = s
  expect(arr).toHaveLength(9)
  // 小于段
  for (let k = 0; k < lt; k++) expect(arr[k]).toBeLessThan(key)
  // 等值段
  for (let k = lt; k < i; k++) expect(arr[k]).toBe(key)
  // 大于段
  for (let k = gt + 1; k < arr.length; k++) expect(arr[k]).toBeGreaterThan(key)
  // 指针不越界、有序
  expect(0).toBeLessThanOrEqual(lt)
  expect(lt).toBeLessThanOrEqual(i)
  expect(i).toBeLessThanOrEqual(gt + 1)
  expect(gt).toBeLessThan(arr.length)
}

/** 点「单步」直到划分完成（防死循环上限），返回步数 */
async function stepToEnd() {
  let steps = 0
  while (!noteText().includes('划分完成') && steps < 200) {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '单步' }))
    })
    steps++
  }
  expect(noteText()).toContain('划分完成')
  return steps
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('CodePanel：初始渲染', () => {
  it('展示 Sort.c 264–288 行的划分循环', () => {
    render(<CodePanel />)
    expect(document.querySelector('.code__file')?.textContent).toBe('C_Data_Structures/7.Sort/Sort.c')
    const nos = [...document.querySelectorAll('.code__no')]
    expect(nos[0].textContent).toBe('264')
    expect(nos[nos.length - 1].textContent).toBe('288')
    // 展开按钮披露源码行数
    expect(screen.getByRole('button', { name: /展开完整源码/ }).textContent).toContain('25 行')
  })

  it('默认数组与 key 提示', () => {
    render(<CodePanel />)
    const s = readState()
    expect(s.arr).toEqual(DEFAULT_ARRAY)
    expect(s.lt).toBe(0)
    expect(s.i).toBe(0)
    expect(s.gt).toBe(8)
    expect(noteText()).toContain('key = 4')
  })

  it('未开始演示时不高亮任何源码行', () => {
    render(<CodePanel />)
    expect(document.querySelector('.code__line--active')).toBeNull()
    expect(document.querySelector('.code--stepping')).toBeNull()
  })
})

describe('CodePanel：三路划分的正确性', () => {
  it('每一步都保持区间不变量', async () => {
    render(<CodePanel />)
    const key = DEFAULT_ARRAY[0]
    let steps = 0
    // 初始状态也满足不变量（等值段为空、未检查区为全部）
    while (!noteText().includes('划分完成') && steps < 200) {
      expectInvariants(readState(), key)
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '单步' }))
      })
      steps++
    }
    expect(noteText()).toContain('划分完成')
    expect(steps).toBeGreaterThan(0)
  })

  it('默认数组的划分结果（金标准）', async () => {
    render(<CodePanel />)
    await stepToEnd()
    const s = readState()
    // 手工推演 DEFAULT_ARRAY 的三路划分终态
    expect(s.arr).toEqual([3, 2, 1, 4, 4, 4, 4, 7, 6])
    expect(s.lt).toBe(3)
    expect(s.gt).toBe(6)
    // 等值段长度 = 数组里等于 key 的元素个数（4 个）
    expect(s.gt - s.lt + 1).toBe(DEFAULT_ARRAY.filter((v) => v === 4).length)
    expect(noteText()).toContain('中间 4 个等于 4')
  })

  it('划分终态：小于段全小、等值段全等、大于段全大', async () => {
    render(<CodePanel />)
    await stepToEnd()
    const { lt, gt, arr } = readState()
    for (let k = 0; k < lt; k++) expect(arr[k]).toBeLessThan(4)
    for (let k = lt; k <= gt; k++) expect(arr[k]).toBe(4)
    for (let k = gt + 1; k < arr.length; k++) expect(arr[k]).toBeGreaterThan(4)
  })

  it('划分后数组仍是原数组的排列（没有元素凭空出现或消失）', async () => {
    render(<CodePanel />)
    await stepToEnd()
    const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b)
    expect(sorted(readState().arr)).toEqual(sorted(DEFAULT_ARRAY))
  })

  it('随机生成的数组同样能正确划分', async () => {
    render(<CodePanel />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '随机生成数组' }))
    })
    const key = readState().arr[0]
    expect(key).toBeGreaterThanOrEqual(3)
    expect(key).toBeLessThanOrEqual(6)
    // 随机数组约束：等于 key 的元素 3~4 个（否则演示失去意义）
    expect(readState().arr.filter((v) => v === key).length).toBeGreaterThanOrEqual(3)
    await stepToEnd()
    const { lt, gt, arr } = readState()
    for (let k = 0; k < lt; k++) expect(arr[k]).toBeLessThan(key)
    for (let k = lt; k <= gt; k++) expect(arr[k]).toBe(key)
    for (let k = gt + 1; k < arr.length; k++) expect(arr[k]).toBeGreaterThan(key)
  })

  it('等值段不再出现在后续递归中（递归边界提示）', async () => {
    render(<CodePanel />)
    await stepToEnd()
    expect(noteText()).toContain('不再递归')
  })
})

describe('CodePanel：演示控制', () => {
  it('单步推进：高亮源码行、指针同步移动', async () => {
    render(<CodePanel />)
    // 默认数组第一步：a[0]=4 == key → i 右移
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '单步' }))
    })
    const s = readState()
    expect(s.i).toBe(1)
    expect(noteText()).toContain('== 4')
    expect(document.querySelectorAll('.code__line--active').length).toBeGreaterThan(0)
    expect(document.querySelector('.code--stepping')).not.toBeNull()
  })

  it('重置：回到初始状态，重置按钮恢复禁用', async () => {
    render(<CodePanel />)
    const reset = screen.getByRole('button', { name: '重置' })
    expect(reset).toBeDisabled()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '单步' }))
    })
    expect(reset).toBeEnabled()
    await act(async () => {
      fireEvent.click(reset)
    })
    expect(readState().i).toBe(0)
    expect(noteText()).toContain('key = 4')
    expect(reset).toBeDisabled()
  })

  it('运行：按节奏自动推进，播完自动停在终态并变回「重播」', async () => {
    render(<CodePanel />)
    const play = screen.getByRole('button', { name: '运行' })
    await act(async () => {
      fireEvent.click(play)
    })
    expect(screen.getByRole('button', { name: '暂停' })).toBeEnabled()

    // 快进足够的播放周期（每步 850ms）
    await act(async () => {
      vi.advanceTimersByTime(850 * 40)
    })
    expect(noteText()).toContain('划分完成')
    // 播放自动结束，按钮变为重播
    expect(screen.getByRole('button', { name: '重播' })).toBeEnabled()

    // 重播回到第一步
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '重播' }))
    })
    expect(readState().i).toBe(0)
  })

  it('暂停：停住当前步', async () => {
    render(<CodePanel />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '运行' }))
    })
    await act(async () => {
      vi.advanceTimersByTime(850 * 3)
    })
    const at = readState()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '暂停' }))
    })
    await act(async () => {
      vi.advanceTimersByTime(850 * 10)
    })
    expect(readState()).toEqual(at) // 时间在走，状态不动
  })

  it('展开/收起源码', async () => {
    render(<CodePanel />)
    const fold = screen.getByRole('button', { name: /展开完整源码/ })
    expect(fold).toHaveAttribute('aria-expanded', 'false')
    await act(async () => {
      fireEvent.click(fold)
    })
    expect(fold).toHaveAttribute('aria-expanded', 'true')
    expect(fold.textContent).toContain('收起源码')
  })
})
