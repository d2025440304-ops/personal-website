import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import {
  InlineEditContext,
  patchChannelMetaField,
  patchField,
  patchHeroLines,
  patchNestedField,
  patchObjectArrayAt,
  patchStringArrayAt,
  type InlineEditContextValue,
  type InlineTarget,
} from './inlineEditContext'
import { EditableImageTrigger, EditableText, InlineAddButton, InlineInspectButton } from './InlineEditable'

const heroTarget: InlineTarget = { kind: 'singleton', channel: 'tech', type: 'hero' }

function makeCtx(overrides: Partial<InlineEditContextValue> = {}): InlineEditContextValue {
  return {
    updateTarget: vi.fn(),
    uploadImageToTarget: vi.fn(async () => {}),
    clearImageTarget: vi.fn(),
    createInlineItem: vi.fn(async () => {}),
    openInspector: vi.fn(),
    notifyError: vi.fn(),
    uploadingKey: null,
    ...overrides,
  }
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('InlineEditable', () => {
  it('访客态（无 InlineEditContext）只渲染纯文本内容，不注入编辑控件', () => {
    render(
      <div>
        <EditableText target={heroTarget} label="导语" value="纯展示文案" applyValue={(cur, v) => ({ ...cur, lede: v })} />
        <EditableImageTrigger target={heroTarget} label="背景图" hasCustomImage={false} />
        <InlineInspectButton target={heroTarget} label="属性" />
        <InlineAddButton channel="life" type="life_moment" label="新增" />
      </div>,
    )
    expect(screen.getByText('纯展示文案')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('画布态点击文本进入原地编辑，支持实时同步、Enter 确认与 Esc 取消', () => {
    const ctx = makeCtx()
    render(
      <InlineEditContext.Provider value={ctx}>
        <EditableText target={heroTarget} label="标题" value="旧标题" applyValue={(cur, v) => ({ ...cur, lede: v })} />
      </InlineEditContext.Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: '点击编辑标题' }))
    const input = screen.getByLabelText('编辑标题')
    fireEvent.change(input, { target: { value: '新标题' } })
    expect(ctx.updateTarget).toHaveBeenCalled()

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.queryByLabelText('编辑标题')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '点击编辑标题' }))
    fireEvent.click(screen.getByLabelText('编辑标题').closest('.ie-editing')!)
    fireEvent.keyDown(screen.getByLabelText('编辑标题'), { key: 'Escape' })
    expect(screen.queryByLabelText('编辑标题')).toBeNull()

    fireEvent.keyDown(screen.getByRole('button', { name: '点击编辑标题' }), { key: 'Enter' })
    expect(screen.getByLabelText('编辑标题')).toBeInTheDocument()
    fireEvent.blur(screen.getByLabelText('编辑标题'))
  })

  it('支持多行编辑、拖拽/选图上传、格式校验拦截、恢复默认与详情/新增入口', () => {
    const ctx = makeCtx()
    render(
      <InlineEditContext.Provider value={ctx}>
        <EditableText
          target={heroTarget}
          label="多行导语"
          multiline
          value="第一段"
          applyValue={(cur, v) => ({ ...cur, lede: v })}
        />
        <EditableImageTrigger target={heroTarget} imageField="bgImage" label="背景图" hasCustomImage />
        <InlineInspectButton target={heroTarget} label="属性面板" />
        <InlineAddButton channel="thoughts" type="thought_fragment" label="记一句" />
      </InlineEditContext.Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: '点击编辑多行导语' }))
    const textarea = screen.getByLabelText('编辑多行导语')
    fireEvent.change(textarea, { target: { value: '改写段落' } })
    fireEvent.keyDown(textarea, { key: 'Enter', metaKey: true })

    const overlay = screen.getByRole('button', { name: '点击或拖拽上传背景图' })
    const badFile = new File(['x'], 'note.txt', { type: 'text/plain' })
    fireEvent.dragOver(overlay)
    fireEvent.dragLeave(overlay, { relatedTarget: null })
    fireEvent.dragOver(overlay)
    fireEvent.drop(overlay, { dataTransfer: { files: [badFile] } })
    expect(ctx.notifyError).toHaveBeenCalledWith('仅支持 JPG、PNG 或静态 WebP 图片')
    fireEvent.keyDown(overlay, { key: 'Enter' })

    const goodFile = new File(['img'], 'bg.webp', { type: 'image/webp' })
    fireEvent.change(screen.getByLabelText('选择背景图'), { target: { files: [goodFile] } })
    expect(ctx.uploadImageToTarget).toHaveBeenCalledWith(heroTarget, goodFile, 'bgImage')

    fireEvent.click(screen.getByRole('button', { name: '恢复默认' }))
    expect(ctx.clearImageTarget).toHaveBeenCalledWith(heroTarget, 'bgImage')

    fireEvent.click(screen.getByRole('button', { name: '属性面板' }))
    expect(ctx.openInspector).toHaveBeenCalledWith(heroTarget)

    fireEvent.click(screen.getByRole('button', { name: '+ 记一句' }))
    expect(ctx.createInlineItem).toHaveBeenCalledWith('thoughts', 'thought_fragment', undefined)
  })

  it('patch 工具函数可正确更新顶层、嵌套与数组字段', () => {
    expect(patchHeroLines({}, 'A\nB')).toEqual({ lines: ['A', 'B'] })
    expect(patchField('title')({}, '新题')).toEqual({ title: '新题' })
    expect(patchNestedField('contactLedes', 'tech')({ contactLedes: { life: 'L' } }, 'T')).toEqual({
      contactLedes: { life: 'L', tech: 'T' },
    })
    expect(patchStringArrayAt('tags', 1)({ tags: ['A', 'B'] }, 'C')).toEqual({ tags: ['A', 'C'] })
    expect(patchObjectArrayAt('milestones', 0, 'label')({ milestones: [{ label: '旧' }] }, '新')).toEqual({
      milestones: [{ label: '新' }],
    })
    expect(patchChannelMetaField('tech', 'label')({ channelMetas: [{ id: 'tech', label: '技术' }] }, '工程')).toEqual({
      channelMetas: [{ id: 'tech', label: '工程' }],
    })
  })
})
