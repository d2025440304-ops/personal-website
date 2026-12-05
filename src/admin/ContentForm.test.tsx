import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import ContentForm from './ContentForm'
import type { ContentRecord } from './contentFormState'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function Harness({
  channel,
  type,
  initial,
  onUploadAndBind = async () => {},
  onInvalidFile = () => {},
}: {
  channel: string
  type: string
  initial: ContentRecord
  onUploadAndBind?: (file: File) => Promise<void>
  onInvalidFile?: (message: string) => void
}) {
  const [data, setData] = useState(initial)
  return (
    <ContentForm
      channel={channel}
      type={type}
      data={data}
      disabled={false}
      uploading={false}
      onChange={setData}
      onUploadAndBind={onUploadAndBind}
      onInvalidFile={onInvalidFile}
    />
  )
}

describe('ContentForm', () => {
  it('支持 hero、life_rhythm、study_track、thought_essay、thought_fragment 可视化编辑与列表排序增删', () => {
    const { rerender } = render(
      <Harness
        channel="life"
        type="hero"
        initial={{ lines: ['第一行', '第二行'], lede: '导语', primaryLabel: '主', secondaryLabel: '次' }}
      />,
    )
    fireEvent.change(screen.getByLabelText('首屏导语'), { target: { value: '新导语' } })
    fireEvent.change(screen.getByLabelText('主按钮文案'), { target: { value: '主按钮' } })
    fireEvent.click(screen.getByRole('button', { name: /增加一行标题/ }))
    fireEvent.change(screen.getByLabelText('首屏主标题（逐行折行）第 3 项'), { target: { value: '第三行' } })
    fireEvent.click(screen.getByRole('button', { name: '上移首屏主标题（逐行折行）第 3 项' }))
    fireEvent.click(screen.getByRole('button', { name: '下移首屏主标题（逐行折行）第 1 项' }))
    fireEvent.click(screen.getByRole('button', { name: '删除首屏主标题（逐行折行）第 3 项' }))
    expect(screen.getByLabelText('首屏导语')).toHaveValue('新导语')

    rerender(
      <Harness
        channel="life"
        type="life_rhythm"
        initial={{ label: '常听', hueVar: '--hue-life', tags: ['Jazz'] }}
      />,
    )
    fireEvent.change(screen.getByLabelText('分组名称'), { target: { value: '唱片' } })
    expect(screen.getByLabelText('分组名称')).toHaveValue('唱片')

    rerender(
      <Harness
        channel="study"
        type="study_track"
        initial={{ id: 'os', num: '01', status: '深入中', hueVar: '--hue-study', title: 'OS', summary: '说明', topics: ['内存'] }}
      />,
    )
    fireEvent.change(screen.getByLabelText('当前状态'), { target: { value: '已成体系' } })
    expect(screen.getByLabelText('当前状态')).toHaveValue('已成体系')

    rerender(
      <Harness
        channel="thoughts"
        type="thought_essay"
        initial={{ id: 'e1', num: '01', date: '2026-12', topic: '秩序', title: '随笔', lead: '引子', paragraphs: ['一段'] }}
      />,
    )
    fireEvent.change(screen.getByLabelText('正文段落第 1 项'), { target: { value: '改写段落' } })
    expect(screen.getByLabelText('正文段落第 1 项')).toHaveValue('改写段落')

    rerender(
      <Harness
        channel="thoughts"
        type="thought_fragment"
        initial={{ id: 'f1', quote: '金句', context: '背景', date: '2026-12' }}
      />,
    )
    fireEvent.change(screen.getByLabelText('句摘正文'), { target: { value: '新句摘' } })
    expect(screen.getByLabelText('句摘正文')).toHaveValue('新句摘')
  })

  it('项目档案支持修改 shot.alt、移除截图、Finder 选图与拒绝非图片格式', () => {
    const onUpload = vi.fn(async () => {})
    const onInvalid = vi.fn()
    render(
      <Harness
        channel="tech"
        type="tech_project"
        initial={{
          key: 'qt',
          name: 'QuickTranslate',
          link: 'https://github.com/x/y',
          what: '译板',
          detail: '细节',
          tech: ['Swift'],
          layout: 'center',
          hue: 'var(--hue-qt)',
          demo: 'quicktranslate',
          demoLabel: '试玩',
          shot: { src: 'https://cdn.test/a.webp', alt: '旧说明', width: 1024, height: 741 },
        }}
        onUploadAndBind={onUpload}
        onInvalidFile={onInvalid}
      />,
    )

    fireEvent.change(screen.getByLabelText('图片说明（alt 替代文本）'), { target: { value: '新截图说明' } })
    expect(screen.getByLabelText('图片说明（alt 替代文本）')).toHaveValue('新截图说明')

    fireEvent.change(screen.getByLabelText('互动演示组件'), { target: { value: '' } })
    expect(screen.getByLabelText('互动演示组件')).toHaveValue('')

    const badFile = new File(['hello'], 'doc.txt', { type: 'text/plain' })
    const dropzone = screen.getByRole('region', { name: '项目截图拖拽上传区' })
    fireEvent.dragOver(dropzone)
    fireEvent.drop(dropzone, { dataTransfer: { files: [badFile] } })
    expect(onInvalid).toHaveBeenCalledWith('仅支持 JPG、PNG 或静态 WebP 图片')

    const goodFile = new File(['img'], 'shot.webp', { type: 'image/webp' })
    fireEvent.change(screen.getByLabelText('项目截图文件选择'), { target: { files: [goodFile] } })
    expect(onUpload).toHaveBeenCalledWith(goodFile)

    fireEvent.click(screen.getByRole('button', { name: '移除图片' }))
    expect(screen.getByText(/将 JPG \/ PNG \/ WebP 拖到这里/)).toBeInTheDocument()
  })
})
