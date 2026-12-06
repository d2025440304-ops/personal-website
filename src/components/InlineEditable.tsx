import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { isSupportedImageFile, type ContentRecord } from '../admin/contentFormState'
import type { ChannelId } from '../data/channels'
import { targetKey, useInlineEdit, type InlineTarget } from './inlineEditContext'
import './InlineEditable.css'

type EditableTextProps = {
  target: InlineTarget
  label: string
  value: string
  /** 简单顶层字段名；传 field 时无需再写 applyValue 回调 */
  field?: string
  multiline?: boolean
  placeholder?: string
  className?: string
  /** 自定义写回逻辑；不传时默认按 field 写入顶层字段 */
  applyValue?: (data: ContentRecord, nextValue: string) => ContentRecord
  /** 访客态或未进入编辑时呈现的内容；不传则直接显示 value */
  children?: ReactNode
}

/**
 * 原地可编辑文本：
 * - 普通访客态（context 为 null）直接原样透传 children / value，零额外 DOM 与开销；
 * - 后台画布态悬停高亮，点击直接在当前字体、字号和位置进入编辑，回车/失焦写回草稿。
 */
export function EditableText({
  target,
  label,
  value,
  field,
  multiline = false,
  placeholder = '点击填写…',
  className = '',
  applyValue,
  children,
}: EditableTextProps) {
  const ctx = useInlineEdit()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)

  useEffect(() => {
    if (!editing) return
    const el = inputRef.current
    if (!el) return
    el.focus()
    const len = el.value.length
    try {
      el.setSelectionRange(len, len)
    } catch {
      // 某些类型不支持选区时忽略
    }
  }, [editing])

  if (!ctx) {
    return <>{children ?? value}</>
  }

  const updateDraftValue = (nextText: string) => {
    ctx.updateTarget(target, (current) => {
      if (applyValue) return applyValue(current, nextText)
      if (field) return { ...current, [field]: nextText }
      return current
    })
  }

  const commit = (nextText = draft) => {
    setEditing(false)
    if (nextText !== value) {
      updateDraftValue(nextText)
    }
  }

  const cancel = () => {
    setDraft(value)
    setEditing(false)
  }

  const startEditing = (event: MouseEvent<HTMLElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setDraft(value)
    setEditing(true)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      cancel()
      return
    }
    if (!multiline && event.key === 'Enter') {
      event.preventDefault()
      commit()
      return
    }
    if (multiline && (event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      commit()
    }
  }

  if (editing) {
    return (
      <span
        className={`ie-editing ${multiline ? 'ie-editing--multi' : ''} ${className}`}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
        }}
      >
        {multiline ? (
          <textarea
            ref={(el) => {
              inputRef.current = el
            }}
            aria-label={`编辑${label}`}
            className="ie-input ie-input--textarea"
            rows={Math.min(10, Math.max(2, draft.split('\n').length))}
            value={draft}
            placeholder={placeholder}
            onChange={(e) => {
              const next = e.target.value
              setDraft(next)
              updateDraftValue(next)
            }}
            onBlur={() => commit(draft)}
            onKeyDown={onKeyDown}
          />
        ) : (
          <input
            ref={(el) => {
              inputRef.current = el
            }}
            aria-label={`编辑${label}`}
            className="ie-input"
            value={draft}
            placeholder={placeholder}
            onChange={(e) => {
              const next = e.target.value
              setDraft(next)
              updateDraftValue(next)
            }}
            onBlur={() => commit(draft)}
            onKeyDown={onKeyDown}
          />
        )}
      </span>
    )
  }

  const display = children ?? (value || placeholder)
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={`点击编辑${label}`}
      data-inline-label={label}
      className={`ie-text ${!value ? 'ie-text--empty' : ''} ${className}`}
      onClick={startEditing}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          e.stopPropagation()
          setDraft(value)
          setEditing(true)
        }
      }}
    >
      {display}
    </span>
  )
}

type EditableImageTriggerProps = {
  target: InlineTarget
  imageField?: string
  label: string
  hasCustomImage: boolean
  /** 仅提供悬浮/角标上传控件，或覆盖整张底图区域支持点击+拖拽传图 */
  mode?: 'overlay' | 'pill'
  className?: string
  onBeforeTrigger?: () => void
}

/**
 * 原地换图触发器（仅后台画布态渲染，访客态返回 null）：
 * 支持直接点击图片/背景打开 Finder 上传，或把图片文件直接拖到画面上松手上传。
 */
export function EditableImageTrigger({
  target,
  imageField = 'bgImage',
  label,
  hasCustomImage,
  mode = 'overlay',
  className = '',
  onBeforeTrigger,
}: EditableImageTriggerProps) {
  const ctx = useInlineEdit()
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!ctx) return null

  const key = `${targetKey(target)}:${imageField}`
  const isUploading = ctx.uploadingKey === key

  const handleFile = (file: File | undefined) => {
    if (!file || isUploading) return
    if (!isSupportedImageFile(file)) {
      ctx.notifyError('仅支持 JPG、PNG 或静态 WebP 图片')
      return
    }
    void ctx.uploadImageToTarget(target, file, imageField)
  }

  const onDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setDragOver(true)
  }

  const onDragLeave = (event: DragEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setDragOver(false)
  }

  const onDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setDragOver(false)
    handleFile(event.dataTransfer.files?.[0])
  }

  const openPicker = (event: MouseEvent<HTMLElement>) => {
    event.preventDefault()
    event.stopPropagation()
    onBeforeTrigger?.()
    fileRef.current?.click()
  }

  return (
    <div
      className={`ie-image ie-image--${mode} ${dragOver ? 'ie-image--drag' : ''} ${className}`}
      onDragOver={onDragOver}
      onDragEnter={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={mode === 'overlay' ? openPicker : undefined}
      role={mode === 'overlay' ? 'button' : undefined}
      tabIndex={mode === 'overlay' ? 0 : undefined}
      aria-label={mode === 'overlay' ? `点击或拖拽上传${label}` : undefined}
      onKeyDown={
        mode === 'overlay'
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                e.stopPropagation()
                fileRef.current?.click()
              }
            }
          : undefined
      }
    >
      <input
        ref={fileRef}
        className="ie-file-input"
        type="file"
        aria-label={`选择${label}`}
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          handleFile(file)
        }}
      />
      <div className="ie-image__bar" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="ie-pill ie-pill--accent"
          disabled={isUploading}
          onClick={openPicker}
        >
          {isUploading ? '上传处理中…' : dragOver ? `松手上传${label}` : `更换${label}`}
        </button>
        {hasCustomImage && (
          <button
            type="button"
            className="ie-pill"
            disabled={isUploading}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              ctx.clearImageTarget(target, imageField)
            }}
          >
            恢复默认
          </button>
        )}
      </div>
    </div>
  )
}

/** 板块或卡片上的「高级属性 / 详情」小入口（仅后台画布态渲染） */
export function InlineInspectButton({
  target,
  label = '属性',
  className = '',
}: {
  target: InlineTarget
  label?: string
  className?: string
}) {
  const ctx = useInlineEdit()
  if (!ctx) return null

  return (
    <button
      type="button"
      className={`ie-pill ie-inspect-btn ${className}`}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        ctx.openInspector(target)
      }}
    >
      {label}
    </button>
  )
}

/** 板块标题旁的「+ 就地新增」按钮（仅后台画布态渲染） */
export function InlineAddButton({
  channel,
  type,
  label,
  preset,
}: {
  channel: ChannelId
  type: string
  label: string
  preset?: ContentRecord
}) {
  const ctx = useInlineEdit()
  if (!ctx) return null

  return (
    <button
      type="button"
      className="ie-pill ie-pill--accent ie-add-btn"
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void ctx.createInlineItem(channel, type, preset)
      }}
    >
      + {label}
    </button>
  )
}
