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

  const updateProjectShot = (updater: (shot: ContentRecord) => ContentRecord | null) => {
    const next = cloneContentRecord(data)
    const currentShot = isContentRecord(next.shot) ? next.shot : {}
    const updated = updater(currentShot)
    if (updated === null) {
      delete next.shot
    } else {
      next.shot = updated
    }
    onChange(next)
  }

  const renderFields = () => {
    switch (type) {
      case 'hero':
        return (
          <div className="admin-form-stack">
            <StringListField
              label="首屏主标题（逐行折行）"
              items={readStringArray(data, 'lines')}
              addLabel="增加一行标题"
              disabled={disabled}
              onChange={(lines) => updateField('lines', lines)}
            />
            <label className="admin-field">
              首屏导语
              <textarea
                rows={3}
                value={readString(data, 'lede')}
                disabled={disabled}
                onChange={(event) => updateField('lede', event.target.value)}
              />
            </label>
            <div className="admin-form-grid">
              <label className="admin-field">
                主按钮文案
                <input
                  value={readString(data, 'primaryLabel')}
                  disabled={disabled}
                  onChange={(event) => updateField('primaryLabel', event.target.value)}
                />
              </label>
              <label className="admin-field">
                次按钮文案
                <input
                  value={readString(data, 'secondaryLabel')}
                  disabled={disabled}
                  onChange={(event) => updateField('secondaryLabel', event.target.value)}
                />
              </label>
            </div>
          </div>
        )

      case 'life_moment':
        return (
          <div className="admin-form-stack">
            <label className="admin-field">
              标题
              <input
                value={readString(data, 'title')}
                disabled={disabled}
                onChange={(event) => updateField('title', event.target.value)}
              />
            </label>
            <div className="admin-form-grid admin-form-grid--4">
              <label className="admin-field">
                片号
                <input
                  value={readString(data, 'frameNo')}
                  placeholder="01A"
                  disabled={disabled}
                  onChange={(event) => updateField('frameNo', event.target.value)}
                />
              </label>
              <label className="admin-field">
                日期
                <input
                  value={readString(data, 'date')}
                  placeholder="2026-10"
                  disabled={disabled}
                  onChange={(event) => updateField('date', event.target.value)}
                />
              </label>
              <label className="admin-field">
                分类
                <select
                  value={readString(data, 'category') || '日常'}
                  disabled={disabled}
                  onChange={(event) => updateField('category', event.target.value)}
                >
                  <option value="光影">光影</option>
                  <option value="城市">城市</option>
                  <option value="日常">日常</option>
                </select>
              </label>
              <label className="admin-field">
                地点
                <input
                  value={readString(data, 'location')}
                  disabled={disabled}
                  onChange={(event) => updateField('location', event.target.value)}
                />
              </label>
            </div>
            <label className="admin-field">
              记录文字
              <textarea
                rows={4}
                value={readString(data, 'excerpt')}
                disabled={disabled}
                onChange={(event) => updateField('excerpt', event.target.value)}
              />
            </label>
            <div className="admin-form-grid">
              <label className="admin-field">
                拍摄参数 / EXIF
                <input
                  value={readString(data, 'exif')}
                  placeholder="35mm · f/2.0 · 1/250s"
                  disabled={disabled}
                  onChange={(event) => updateField('exif', event.target.value)}
                />
              </label>
              <label className="admin-field">
                底片氛围色（RGB）
                <input
                  value={readString(data, 'accentTint')}
                  placeholder="232 168 96"
                  disabled={disabled}
                  onChange={(event) => updateField('accentTint', event.target.value)}
                />
              </label>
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
              <label className="admin-field">
                分组名称
                <input
                  value={readString(data, 'label')}
                  disabled={disabled}
                  onChange={(event) => updateField('label', event.target.value)}
                />
              </label>
              <label className="admin-field">
                色调 CSS 变量
                <input
                  value={readString(data, 'hueVar')}
                  placeholder="--hue-life"
                  disabled={disabled}
                  onChange={(event) => updateField('hueVar', event.target.value)}
                />
              </label>
            </div>
            <StringListField
              label="标签列表"
              items={readStringArray(data, 'tags')}
              addLabel="增加一个标签"
              disabled={disabled}
              onChange={(tags) => updateField('tags', tags)}
            />
          </div>
        )

      case 'study_track':
        return (
          <div className="admin-form-stack">
            <div className="admin-form-grid admin-form-grid--3">
              <label className="admin-field">
                序号
                <input
                  value={readString(data, 'num')}
                  placeholder="01"
                  disabled={disabled}
                  onChange={(event) => updateField('num', event.target.value)}
                />
              </label>
              <label className="admin-field">
                当前状态
                <select
                  value={readString(data, 'status') || '持续补充'}
                  disabled={disabled}
                  onChange={(event) => updateField('status', event.target.value)}
                >
                  <option value="深入中">深入中</option>
                  <option value="已成体系">已成体系</option>
                  <option value="持续补充">持续补充</option>
                </select>
              </label>
              <label className="admin-field">
                色调 CSS 变量
                <input
                  value={readString(data, 'hueVar')}
                  placeholder="--hue-study"
                  disabled={disabled}
                  onChange={(event) => updateField('hueVar', event.target.value)}
                />
              </label>
            </div>
            <label className="admin-field">
              主线标题
              <input
                value={readString(data, 'title')}
                disabled={disabled}
                onChange={(event) => updateField('title', event.target.value)}
              />
            </label>
            <label className="admin-field">
              主线说明
              <textarea
                rows={4}
                value={readString(data, 'summary')}
                disabled={disabled}
                onChange={(event) => updateField('summary', event.target.value)}
              />
            </label>
            <StringListField
              label="核心主题"
              items={readStringArray(data, 'topics')}
              addLabel="增加一个主题"
              disabled={disabled}
              onChange={(topics) => updateField('topics', topics)}
            />
          </div>
        )

      case 'study_note':
        return (
          <div className="admin-form-stack">
            <div className="admin-form-grid admin-form-grid--3">
              <label className="admin-field">
                内容分类
                <select
                  value={readString(data, 'kind') || '笔记'}
                  disabled={disabled}
                  onChange={(event) => updateField('kind', event.target.value)}
                >
                  <option value="笔记">笔记</option>
                  <option value="书单">书单</option>
                </select>
              </label>
              <label className="admin-field">
                日期
                <input
                  value={readString(data, 'date')}
                  placeholder="2026-12"
                  disabled={disabled}
                  onChange={(event) => updateField('date', event.target.value)}
                />
              </label>
              <label className="admin-field">
                主题标签
                <input
                  value={readString(data, 'topic')}
                  disabled={disabled}
                  onChange={(event) => updateField('topic', event.target.value)}
                />
              </label>
            </div>
            <label className="admin-field">
              标题
              <input
                value={readString(data, 'title')}
                disabled={disabled}
                onChange={(event) => updateField('title', event.target.value)}
              />
            </label>
            <label className="admin-field">
              摘要
              <textarea
                rows={4}
                value={readString(data, 'summary')}
                disabled={disabled}
                onChange={(event) => updateField('summary', event.target.value)}
              />
            </label>
            <StringListField
              label="核心要点"
              items={readStringArray(data, 'takeaways')}
              addLabel="增加一条要点"
              multiline
              disabled={disabled}
              onChange={(takeaways) => updateField('takeaways', takeaways)}
            />
          </div>
        )

      case 'thought_essay':
        return (
          <div className="admin-form-stack">
            <div className="admin-form-grid admin-form-grid--3">
              <label className="admin-field">
                序号
                <input
                  value={readString(data, 'num')}
                  placeholder="01"
                  disabled={disabled}
                  onChange={(event) => updateField('num', event.target.value)}
                />
              </label>
              <label className="admin-field">
                日期
                <input
                  value={readString(data, 'date')}
                  placeholder="2026-12"
                  disabled={disabled}
                  onChange={(event) => updateField('date', event.target.value)}
                />
              </label>
              <label className="admin-field">
                主题
                <select
                  value={readString(data, 'topic') || '秩序'}
                  disabled={disabled}
                  onChange={(event) => updateField('topic', event.target.value)}
                >
                  <option value="秩序">秩序</option>
                  <option value="创作">创作</option>
                  <option value="慢行">慢行</option>
                </select>
              </label>
            </div>
            <label className="admin-field">
              随笔标题
              <input
                value={readString(data, 'title')}
                disabled={disabled}
                onChange={(event) => updateField('title', event.target.value)}
              />
            </label>
            <label className="admin-field">
              引子
              <textarea
                rows={3}
                value={readString(data, 'lead')}
                disabled={disabled}
                onChange={(event) => updateField('lead', event.target.value)}
              />
            </label>
            <StringListField
              label="正文段落"
              items={readStringArray(data, 'paragraphs')}
              addLabel="增加一段正文"
              multiline
              disabled={disabled}
              onChange={(paragraphs) => updateField('paragraphs', paragraphs)}
            />
          </div>
        )

      case 'thought_fragment':
        return (
          <div className="admin-form-stack">
            <label className="admin-field">
              句摘正文
              <textarea
                rows={4}
                value={readString(data, 'quote')}
                disabled={disabled}
                onChange={(event) => updateField('quote', event.target.value)}
              />
            </label>
            <div className="admin-form-grid">
              <label className="admin-field">
                背景说明
                <input
                  value={readString(data, 'context')}
                  disabled={disabled}
                  onChange={(event) => updateField('context', event.target.value)}
                />
              </label>
              <label className="admin-field">
                日期
                <input
                  value={readString(data, 'date')}
                  placeholder="2026-12"
                  disabled={disabled}
                  onChange={(event) => updateField('date', event.target.value)}
                />
              </label>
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
        const demoValue = readString(data, 'demo')

        return (
          <div className="admin-form-stack">
            <div className="admin-form-grid">
              <label className="admin-field">
                项目名称
                <input
                  value={readString(data, 'name')}
                  disabled={disabled}
                  onChange={(event) => updateField('name', event.target.value)}
                />
              </label>
              <label className="admin-field">
                仓库或项目链接
                <input
                  value={readString(data, 'link')}
                  placeholder="https://github.com/..."
                  disabled={disabled}
                  onChange={(event) => updateField('link', event.target.value)}
                />
              </label>
            </div>
            <label className="admin-field">
              一句话说明
              <input
                value={readString(data, 'what')}
                disabled={disabled}
                onChange={(event) => updateField('what', event.target.value)}
              />
            </label>
            <label className="admin-field">
              技术难点与细节
              <textarea
                rows={4}
                value={readString(data, 'detail')}
                disabled={disabled}
                onChange={(event) => updateField('detail', event.target.value)}
              />
            </label>
            <StringListField
              label="技术栈"
              items={readStringArray(data, 'tech')}
              addLabel="增加一项技术栈"
              disabled={disabled}
              onChange={(tech) => updateField('tech', tech)}
            />
            <div className="admin-form-grid admin-form-grid--4">
              <label className="admin-field">
                展示版式
                <select
                  value={readString(data, 'layout') || 'center'}
                  disabled={disabled}
                  onChange={(event) => updateField('layout', event.target.value)}
                >
                  <option value="center">居中展台（center）</option>
                  <option value="split">左右分栏（split）</option>
                  <option value="code">代码面板（code）</option>
                </select>
              </label>
              <label className="admin-field">
                互动演示组件
                <select
                  value={demoValue}
                  disabled={disabled}
                  onChange={(event) => onChange(setOptionalField(data, 'demo', event.target.value))}
                >
                  <option value="">无</option>
                  <option value="quicktranslate">QuickTranslate 竞速</option>
                  <option value="claude-gui">Claude Code GUI</option>
                  <option value="code-panel">三路快排源码</option>
                </select>
              </label>
              <label className="admin-field">
                演示按钮文案
                <input
                  value={readString(data, 'demoLabel')}
                  placeholder="如：试玩四路竞速"
                  disabled={disabled}
                  onChange={(event) => onChange(setOptionalField(data, 'demoLabel', event.target.value))}
                />
              </label>
              <label className="admin-field">
                主题色变量
                <input
                  value={readString(data, 'hue')}
                  placeholder="var(--hue-qt)"
                  disabled={disabled}
                  onChange={(event) => updateField('hue', event.target.value)}
                />
              </label>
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
