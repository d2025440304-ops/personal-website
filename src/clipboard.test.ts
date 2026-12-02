import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyText } from './components/clipboard'

/**
 * 剪贴板助手的三条路径。
 * 关键契约是「返回值必须可信」：界面靠它决定要不要说"已复制"，
 * 在 http 下（clipboard 整个不存在）绝不能说成功。
 */

const deleteClipboard = () => Reflect.deleteProperty(navigator, 'clipboard')
const deleteExecCommand = () => Reflect.deleteProperty(document, 'execCommand')

function mockClipboard(impl: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn(impl) },
    configurable: true,
  })
}

function mockExecCommand(impl: () => boolean) {
  Object.defineProperty(document, 'execCommand', {
    value: vi.fn(impl),
    configurable: true,
  })
}

afterEach(() => {
  deleteClipboard()
  deleteExecCommand()
  vi.restoreAllMocks()
})

describe('copyText：Clipboard API', () => {
  it('可用时写入原文并返回 true，不走降级路径', async () => {
    let written: string | null = null
    mockClipboard(async (t) => {
      written = t
    })
    mockExecCommand(() => {
      throw new Error('不该走到这里')
    })

    await expect(copyText('快速翻译')).resolves.toBe(true)
    expect(written).toBe('快速翻译')
    expect(document.execCommand).not.toHaveBeenCalled()
  })

  it('写入被拒时返回 false（权限拒绝不假装成功）', async () => {
    mockClipboard(async () => {
      throw new Error('NotAllowedError')
    })
    deleteExecCommand()

    await expect(copyText('文案')).resolves.toBe(false)
  })
})

describe('copyText：降级路径', () => {
  it('没有 clipboard（http 环境）时退回 execCommand，成功返回 true', async () => {
    deleteClipboard()
    mockExecCommand(() => true)

    await expect(copyText('快速翻译')).resolves.toBe(true)
    expect(document.execCommand).toHaveBeenCalledWith('copy')
    // 临时 textarea 用完必须移除，不能留在文档里
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('降级也失败时返回 false', async () => {
    deleteClipboard()
    mockExecCommand(() => false)

    await expect(copyText('文案')).resolves.toBe(false)
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('execCommand 本身不存在时返回 false，不抛异常', async () => {
    deleteClipboard()
    deleteExecCommand()

    await expect(copyText('文案')).resolves.toBe(false)
    expect(document.querySelector('textarea')).toBeNull()
  })
})
