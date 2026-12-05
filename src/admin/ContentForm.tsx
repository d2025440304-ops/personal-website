import { useRef, useState, type DragEvent } from 'react'
import {
  cloneContentRecord,
  isContentRecord,
  isSupportedImageFile,
  readString,
  readStringArray,
  serializeContent,
  setOptionalField,
  type ContentRecord,
} from './contentFormState'

type ContentFormProps = {
  channel: string
  type: string
  data: ContentRecord
  disabled: boolean
  uploading: boolean
  onChange: (next: ContentRecord) => void
  onUploadAndBind: (file: File) => Promise<void>
  onInvalidFile: (message: string) => void
}

type StringListFieldProps = {
  label: string
  hint?: string
  items: string[]
  addLabel: string
  multiline?: boolean
  disabled: boolean
  onChange: (next: string[]) => void
}

function StringListField({ label, hint, items, addLabel, multiline = false, disabled, onChange }: StringListFieldProps) {
  const updateAt = (index: number, value: string) => {
    onChange(items.map((item, idx) => (idx === index ? value : item)))
  }

  const removeAt = (index: number) => {
    const next = items.filter((_, idx) => idx !== index)
    onChange(next.length > 0 ? next : [''])
  }

  const moveAt = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= items.length) return
    const next = [...items]
    const [picked] = next.splice(index, 1)
    next.splice(target, 0, picked)
    onChange(next)
  }

  return (
    <fieldset className="admin-list-field">
      <legend>{label}</legend>
      {hint && <p className="admin-field-hint">{hint}</p>}
      <div className="admin-list-field__rows">
        {items.map((item, index) => (
          <div className={`admin-list-field__row ${multiline ? 'admin-list-field__row--multi' : ''}`} key={index}>
            <span className="admin-list-field__index">{String(index + 1).padStart(2, '0')}</span>
            {multiline ? (
              <textarea
                aria-label={`${label}第 ${index + 1} 项`}
                value={item}
                rows={3}
                disabled={disabled}
                onChange={(event) => updateAt(index, event.target.value)}
              />
            ) : (
              <input
                aria-label={`${label}第 ${index + 1} 项`}
                value={item}
                disabled={disabled}
                onChange={(event) => updateAt(index, event.target.value)}
              />
            )}
            <div className="admin-list-field__controls">
              <button
                type="button"
                className="admin-button admin-button--ghost"
                aria-label={`上移${label}第 ${index + 1} 项`}
                disabled={disabled || index === 0}
                onClick={() => moveAt(index, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="admin-button admin-button--ghost"
                aria-label={`下移${label}第 ${index + 1} 项`}
                disabled={disabled || index === items.length - 1}
                onClick={() => moveAt(index, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                className="admin-button admin-button--ghost"
                aria-label={`删除${label}第 ${index + 1} 项`}
                disabled={disabled || items.length <= 1}
                onClick={() => removeAt(index)}
              >
                删除
              </button>
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="admin-button admin-button--ghost admin-list-field__add"
        disabled={disabled}
        onClick={() => onChange([...items, ''])}
      >
        + {addLabel}
      </button>
    </fieldset>
  )
}

type VisualImageFieldProps = {
  title: string
  imageUrl: string
  metaText?: string
  altValue?: string
  showAlt?: boolean
  disabled: boolean
  uploading: boolean
  onUploadFile: (file: File) => Promise<void>
  onInvalidFile: (message: string) => void
  onChangeAlt?: (alt: string) => void
  onClear: () => void
}

function VisualImageField({
  title,
  imageUrl,
  metaText,
  altValue = '',
  showAlt = false,
  disabled,
  uploading,
  onUploadFile,
  onInvalidFile,
  onChangeAlt,
  onClear,
}: VisualImageFieldProps) {
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFile = (file: File | undefined) => {
    if (!file || disabled || uploading) return
    if (!isSupportedImageFile(file)) {
      onInvalidFile('仅支持 JPG、PNG 或静态 WebP 图片')
      return
    }
    void onUploadFile(file)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (!disabled && !uploading) setDragOver(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setDragOver(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragOver(false)
    handleFile(event.dataTransfer.files?.[0])
  }

  return (
    <section className="admin-image-field">
      <div className="admin-image-field__head">
        <div>
          <h3>{title}</h3>
          <p className="admin-muted">拖拽图片到这里，或点击打开 Finder 选择；上传后自动转 WebP 并填入当前条目。</p>
        </div>
        <div className="admin-image-field__head-actions">
          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled={disabled || uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? '上传中…' : imageUrl ? '替换图片' : '打开 Finder 选图'}
          </button>
          {imageUrl && (
            <button
              type="button"
              className="admin-button admin-button--ghost"
              disabled={disabled || uploading}
              onClick={onClear}
            >
              移除图片
            </button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        className="admin-sr-input"
        type="file"
        aria-label={`${title}文件选择`}
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled || uploading}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          handleFile(file)
        }}
      />

      <div
        className={`admin-dropzone ${dragOver ? 'admin-dropzone--active' : ''}`}
        onDragOver={handleDragOver}
        onDragEnter={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        role="region"
        aria-label={`${title}拖拽上传区`}
      >
        {imageUrl ? (
          <div className="admin-image-field__preview">
            <img src={imageUrl} alt={altValue || title} />
            <div className="admin-image-field__meta">
              <p className="admin-image-field__url" title={imageUrl}>{imageUrl}</p>
              {metaText && <p className="admin-muted">{metaText}</p>}
              {showAlt && onChangeAlt && (
                <label className="admin-field">
                  图片说明（alt 替代文本）
                  <input
                    value={altValue}
                    disabled={disabled}
                    placeholder="描述图片里展示的界面或画面"
                    onChange={(event) => onChangeAlt(event.target.value)}
                  />
                </label>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="admin-dropzone__empty"
            disabled={disabled || uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <span>{dragOver ? '松手立即上传图片' : '将 JPG / PNG / WebP 拖到这里，或点击打开 Finder'}</span>
            <small>也可以直接从下方「图片媒体库」选一张已上传图片</small>
          </button>
        )}
      </div>
    </section>
  )
}

/** 按内容类型渲染可视化表单，替代手写 JSON 编辑器。 */
export default function ContentForm({
  channel,
  type,
  data,
  disabled,
  uploading,
  onChange,
  onUploadAndBind,
  onInvalidFile,
}: ContentFormProps) {
  const updateField = (key: string, value: unknown) => {
    const next = cloneContentRecord(data)
    next[key] = value
    onChange(next)
  }

  const textInput = (label: string, key: string, opts: { placeholder?: string; optional?: boolean } = {}) => (
    <label className="admin-field">
      {label}
      <input
        value={readString(data, key)}
        placeholder={opts.placeholder}
        disabled={disabled}
        onChange={(event) => {
          const val = event.target.value
          if (opts.optional) onChange(setOptionalField(data, key, val))
          else updateField(key, val)
        }}
      />
    </label>
  )

  const textareaInput = (label: string, key: string, rows = 4) => (
    <label className="admin-field">
      {label}
      <textarea
        rows={rows}
        value={readString(data, key)}
        disabled={disabled}
        onChange={(event) => updateField(key, event.target.value)}
      />
    </label>
  )

  const selectInput = (
    label: string,
    key: string,
    options: Array<{ value: string; label: string }>,
    opts: { fallback?: string; optional?: boolean } = {},
  ) => (
    <label className="admin-field">
      {label}
      <select
        value={readString(data, key) || opts.fallback || ''}
        disabled={disabled}
        onChange={(event) => {
          const val = event.target.value
          if (opts.optional) onChange(setOptionalField(data, key, val))
          else updateField(key, val)
        }}
      >
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  )

  const listInput = (label: string, key: string, addLabel: string, multiline = false) => (
    <StringListField
      label={label}
      items={readStringArray(data, key)}
      addLabel={addLabel}
      multiline={multiline}
      disabled={disabled}
      onChange={(nextList) => updateField(key, nextList)}
    />
  )

  const updateProjectShot = (updater: (shot: ContentRecord) => ContentRecord | null) => {
    const next = cloneContentRecord(data)
    const currentShot = isContentRecord(next.shot) ? next.shot : {}
    const updated = updater(currentShot)
    if (updated === null) delete next.shot
    else next.shot = updated
    onChange(next)
  }

  const renderFields = () => {
    switch (type) {
      case 'hero':
        return (
          <div className="admin-form-stack">
            {listInput('首屏主标题（逐行折行）', 'lines', '增加一行标题')}
            {textareaInput('首屏导语', 'lede', 3)}
            <div className="admin-form-grid">
              {textInput('主按钮文案', 'primaryLabel')}
              {textInput('次按钮文案', 'secondaryLabel')}
            </div>
          </div>
        )

      case 'life_moment':
        return (
          <div className="admin-form-stack">
            {textInput('标题', 'title')}
            <div className="admin-form-grid admin-form-grid--4">
              {textInput('片号', 'frameNo', { placeholder: '01A' })}
              {textInput('日期', 'date', { placeholder: '2026-10' })}
              {selectInput('分类', 'category', [
                { value: '光影', label: '光影' },
                { value: '城市', label: '城市' },
                { value: '日常', label: '日常' },
              ], { fallback: '日常' })}
              {textInput('地点', 'location')}
            </div>
            {textareaInput('记录文字', 'excerpt', 4)}
            <div className="admin-form-grid">
              {textInput('拍摄参数 / EXIF', 'exif', { placeholder: '35mm · f/2.0 · 1/250s' })}
              {textInput('底片氛围色（RGB）', 'accentTint', { placeholder: '232 168 96' })}
            </div>
            <VisualImageField
              title="切片照片"
              imageUrl={readString(data, 'image')}
              disabled={disabled}
              uploading={uploading}
              onUploadFile={onUploadAndBind}
              onInvalidFile={onInvalidFile}
              onClear={() => onChange(setOptionalField(data, 'image', ''))}
            />
          </div>
        )

      case 'life_rhythm':
        return (
          <div className="admin-form-stack">
            <div className="admin-form-grid">
              {textInput('分组名称', 'label')}
              {textInput('色调 CSS 变量', 'hueVar', { placeholder: '--hue-life' })}
            </div>
            {listInput('标签列表', 'tags', '增加一个标签')}
          </div>
        )

      case 'study_track':
        return (
          <div className="admin-form-stack">
            <div className="admin-form-grid admin-form-grid--3">
              {textInput('序号', 'num', { placeholder: '01' })}
              {selectInput('当前状态', 'status', [
                { value: '深入中', label: '深入中' },
                { value: '已成体系', label: '已成体系' },
                { value: '持续补充', label: '持续补充' },
              ], { fallback: '持续补充' })}
              {textInput('色调 CSS 变量', 'hueVar', { placeholder: '--hue-study' })}
            </div>
            {textInput('主线标题', 'title')}
            {textareaInput('主线说明', 'summary', 4)}
            {listInput('核心主题', 'topics', '增加一个主题')}
          </div>
        )

      case 'study_note':
        return (
          <div className="admin-form-stack">
            <div className="admin-form-grid admin-form-grid--3">
              {selectInput('内容分类', 'kind', [
                { value: '笔记', label: '笔记' },
                { value: '书单', label: '书单' },
              ], { fallback: '笔记' })}
              {textInput('日期', 'date', { placeholder: '2026-12' })}
              {textInput('主题标签', 'topic')}
            </div>
            {textInput('标题', 'title')}
            {textareaInput('摘要', 'summary', 4)}
            {listInput('核心要点', 'takeaways', '增加一条要点', true)}
          </div>
        )

      case 'thought_essay':
        return (
          <div className="admin-form-stack">
            <div className="admin-form-grid admin-form-grid--3">
              {textInput('序号', 'num', { placeholder: '01' })}
              {textInput('日期', 'date', { placeholder: '2026-12' })}
              {selectInput('主题', 'topic', [
                { value: '秩序', label: '秩序' },
                { value: '创作', label: '创作' },
                { value: '慢行', label: '慢行' },
              ], { fallback: '秩序' })}
            </div>
            {textInput('随笔标题', 'title')}
            {textareaInput('引子', 'lead', 3)}
            {listInput('正文段落', 'paragraphs', '增加一段正文', true)}
          </div>
        )

      case 'thought_fragment':
        return (
          <div className="admin-form-stack">
            {textareaInput('句摘正文', 'quote', 4)}
            <div className="admin-form-grid">
              {textInput('背景说明', 'context')}
              {textInput('日期', 'date', { placeholder: '2026-12' })}
            </div>
          </div>
        )

      case 'tech_project': {
        const shot = isContentRecord(data.shot) ? data.shot : null
        const shotSrc = shot ? readString(shot, 'src') : ''
        const shotAlt = shot ? readString(shot, 'alt') : ''
        const shotDims = shot && typeof shot.width === 'number' && typeof shot.height === 'number'
          ? `${shot.width} × ${shot.height} px`
          : undefined

        return (
          <div className="admin-form-stack">
            <div className="admin-form-grid">
              {textInput('项目名称', 'name')}
              {textInput('仓库或项目链接', 'link', { placeholder: 'https://github.com/...' })}
            </div>
            {textInput('一句话说明', 'what')}
            {textareaInput('技术难点与细节', 'detail', 4)}
            {listInput('技术栈', 'tech', '增加一项技术栈')}
            <div className="admin-form-grid admin-form-grid--4">
              {selectInput('展示版式', 'layout', [
                { value: 'center', label: '居中展台（center）' },
                { value: 'split', label: '左右分栏（split）' },
                { value: 'code', label: '代码面板（code）' },
              ], { fallback: 'center' })}
              {selectInput('互动演示组件', 'demo', [
                { value: '', label: '无' },
                { value: 'quicktranslate', label: 'QuickTranslate 竞速' },
                { value: 'claude-gui', label: 'Claude Code GUI' },
                { value: 'code-panel', label: '三路快排源码' },
              ], { optional: true })}
              {textInput('演示按钮文案', 'demoLabel', { placeholder: '如：试玩四路竞速', optional: true })}
              {textInput('主题色变量', 'hue', { placeholder: 'var(--hue-qt)' })}
            </div>
            <VisualImageField
              title="项目截图"
              imageUrl={shotSrc}
              metaText={shotDims}
              altValue={shotAlt}
              showAlt
              disabled={disabled}
              uploading={uploading}
              onUploadFile={onUploadAndBind}
              onInvalidFile={onInvalidFile}
              onChangeAlt={(alt) => updateProjectShot((current) => ({ ...current, alt }))}
              onClear={() => updateProjectShot(() => null)}
            />
          </div>
        )
      }

      default:
        return (
          <p className="admin-alert admin-alert--error">
            暂未识别的内容类型：{channel}/{type}，请检查下方只读数据结构。
          </p>
        )
    }
  }

  return (
    <div className="admin-visual-form">
      {renderFields()}
      <details className="admin-raw-preview">
        <summary>查看底层数据结构（只读）</summary>
        <pre>{serializeContent(data)}</pre>
      </details>
    </div>
  )
}
