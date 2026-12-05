import { useId, useRef, useState, type DragEvent } from 'react'
import { CHANNEL_LABELS } from './contentTypes'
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
import type { HeroImageTarget } from './mediaBinding'

type ContentFormProps = {
  channel: string
  type: string
  data: ContentRecord
  disabled: boolean
  uploading: boolean
  onChange: (next: ContentRecord) => void
  onUploadAndBind: (file: File, targetField?: HeroImageTarget) => Promise<void>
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
  hint?: string
  imageUrl: string
  metaText?: string
  altValue?: string
  showAlt?: boolean
  clearLabel?: string
  disabled: boolean
  uploading: boolean
  onUploadFile: (file: File) => Promise<void>
  onInvalidFile: (message: string) => void
  onChangeAlt?: (alt: string) => void
  onClear: () => void
}

function VisualImageField({
  title,
  hint = '拖拽图片到这里，或点击选择本地文件（自动转 WebP 并实时更新右侧预览）。',
  imageUrl,
  metaText,
  altValue = '',
  showAlt = false,
  clearLabel = '移除图片',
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
          <p className="admin-muted">{hint}</p>
        </div>
        <div className="admin-image-field__head-actions">
          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled={disabled || uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? '上传中…' : imageUrl ? '替换图片' : '选图上传'}
          </button>
          {imageUrl && (
            <button
              type="button"
              className="admin-button admin-button--ghost"
              disabled={disabled || uploading}
              onClick={onClear}
            >
              {clearLabel}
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
            <span>{dragOver ? '松手立即上传图片' : '将 JPG / PNG / WebP 拖到这里，或点击选择本地图片'}</span>
            <small>也可以使用下方媒体库图片一键填入</small>
          </button>
        )}
      </div>
    </section>
  )
}

/** 按内容类型渲染可视化表单，支持全站自由文案、背景图替换和动态分类。 */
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
  const listPrefix = useId()

  const updateField = (key: string, value: unknown) => {
    const next = cloneContentRecord(data)
    next[key] = value
    onChange(next)
  }

  const textInput = (
    label: string,
    key: string,
    opts: { placeholder?: string; optional?: boolean; suggestions?: string[] } = {},
  ) => {
    const listId = opts.suggestions ? `${listPrefix}-${key}` : undefined
    return (
      <label className="admin-field">
        {label}
        <input
          value={readString(data, key)}
          placeholder={opts.placeholder}
          list={listId}
          disabled={disabled}
          onChange={(event) => {
            const val = event.target.value
            if (opts.optional) onChange(setOptionalField(data, key, val))
            else updateField(key, val)
          }}
        />
        {listId && opts.suggestions && (
          <datalist id={listId}>
            {opts.suggestions.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        )}
      </label>
    )
  }

  const textareaInput = (label: string, key: string, rows = 4, placeholder = '') => (
    <label className="admin-field">
      {label}
      <textarea
        rows={rows}
        value={readString(data, key)}
        placeholder={placeholder}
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

  const renderHeroFields = () => {
    const isTech = channel === 'tech'
    return (
      <div className="admin-form-stack">
        {textInput('顶部眉标 / 身份说明（kicker，可留空）', 'kicker', { placeholder: '如：Dai · 大一 · 后端方向' })}
        {listInput('首屏主标题（逐行折行）', 'lines', '增加一行标题')}
        {textareaInput('首屏导语', 'lede', 3)}
        <div className="admin-form-grid">
          {textInput('主按钮文案', 'primaryLabel', { placeholder: '留空则不显示主按钮' })}
          {textInput('次按钮文案', 'secondaryLabel', { placeholder: '留空则不显示次按钮' })}
        </div>

        <VisualImageField
          title={isTech ? '首屏满屏背景图（切片展开）' : '频道首屏背景 / 视觉图'}
          hint="支持拖拽或点击选图；清除后恢复系统内置默认视觉图。"
          imageUrl={readString(data, 'bgImage')}
          clearLabel="恢复默认背景图"
          disabled={disabled}
          uploading={uploading}
          onUploadFile={(file) => onUploadAndBind(file)}
          onInvalidFile={onInvalidFile}
          onClear={() => onChange(setOptionalField(data, 'bgImage', ''))}
        />

        <fieldset className="admin-list-field">
          <legend>本频道各板块标题与导语</legend>
          <div className="admin-form-stack">
            <div className="admin-form-grid">
              {textInput('第一板块标题', 'sectionTitle1', { placeholder: isTech ? '项目' : '切片 / 主线 / 札记' })}
              {isTech
                ? textInput('项目源码链接文案', 'projectLinkLabel', { placeholder: '在 GitHub 查看源码' })
                : textInput('第二板块标题', 'sectionTitle2', { placeholder: '日常 / 笔记与书单 / 句摘' })}
            </div>
            {textareaInput('第一板块导语（可留空隐藏）', 'sectionIntro1', 2)}
            {!isTech && textareaInput('第二板块导语（可留空隐藏）', 'sectionIntro2', 2)}
          </div>
        </fieldset>

        {isTech && (
          <>
            <fieldset className="admin-list-field">
              <legend>首屏头像与白鸽过渡区</legend>
              <div className="admin-form-stack">
                <div className="admin-form-grid">
                  {textInput('头像底部签名', 'avatarCaption', { placeholder: 'C / C++ · macOS' })}
                  {textInput('向下提示语', 'scrollHint', { placeholder: '向下（留空可隐藏）' })}
                </div>
                {textInput('白鸽过渡区引语', 'dovesQuote', { placeholder: '往下，是把东西做出来的记录。' })}
              </div>
            </fieldset>

            <VisualImageField
              title="首屏右侧头像图（同步至顶部导航）"
              hint="清晰正方形头像效果最好；清除后恢复默认头像。"
              imageUrl={readString(data, 'avatarImage')}
              clearLabel="恢复默认头像"
              disabled={disabled}
              uploading={uploading}
              onUploadFile={(file) => onUploadAndBind(file, 'avatarImage')}
              onInvalidFile={onInvalidFile}
              onClear={() => onChange(setOptionalField(data, 'avatarImage', ''))}
            />

            <VisualImageField
              title="白鸽过渡区视觉图"
              imageUrl={readString(data, 'dovesImage')}
              clearLabel="恢复默认白鸽图"
              disabled={disabled}
              uploading={uploading}
              onUploadFile={(file) => onUploadAndBind(file, 'dovesImage')}
              onInvalidFile={onInvalidFile}
              onClear={() => onChange(setOptionalField(data, 'dovesImage', ''))}
            />
          </>
        )}

        <details className="admin-optional-fields">
          <summary>更多辅助属性（bgAlt）</summary>
          <div className="admin-form-stack">
            {textInput('背景图替代说明（bgAlt）', 'bgAlt', { placeholder: '纯装饰背景可留空' })}
          </div>
        </details>
      </div>
    )
  }

  const renderTechAboutFields = () => {
    const milestones = Array.isArray(data.milestones) ? data.milestones.filter(isContentRecord) : []
    const factGroups = Array.isArray(data.factGroups) ? data.factGroups.filter(isContentRecord) : []

    const updateMilestones = (nextList: ContentRecord[]) => updateField('milestones', nextList)
    const updateFactGroups = (nextList: ContentRecord[]) => updateField('factGroups', nextList)

    return (
      <div className="admin-form-stack">
        <div className="admin-form-grid">
          {textInput('板块标题', 'title', { placeholder: '关于' })}
          {textInput('板块副标题（可留空）', 'lede')}
        </div>

        <fieldset className="admin-list-field">
          <legend>个人历程里程碑（随心增删改）</legend>
          <div className="admin-form-stack">
            {milestones.map((item, idx) => (
              <div className="admin-nested-card" key={idx}>
                <div className="admin-nested-card__head">
                  <strong>里程碑 {String(idx + 1).padStart(2, '0')}</strong>
                  <div className="admin-list-field__controls">
                    <button
                      type="button"
                      className="admin-button admin-button--ghost"
                      disabled={disabled || idx === 0}
                      onClick={() => {
                        const copy = [...milestones]
                        const [picked] = copy.splice(idx, 1)
                        copy.splice(idx - 1, 0, picked)
                        updateMilestones(copy)
                      }}
                    >
                      上移
                    </button>
                    <button
                      type="button"
                      className="admin-button admin-button--ghost"
                      disabled={disabled || idx === milestones.length - 1}
                      onClick={() => {
                        const copy = [...milestones]
                        const [picked] = copy.splice(idx, 1)
                        copy.splice(idx + 1, 0, picked)
                        updateMilestones(copy)
                      }}
                    >
                      下移
                    </button>
                    <button
                      type="button"
                      className="admin-button admin-button--ghost"
                      disabled={disabled}
                      onClick={() => updateMilestones(milestones.filter((_, i) => i !== idx))}
                    >
                      删除
                    </button>
                  </div>
                </div>
                <div className="admin-form-grid admin-form-grid--3">
                  <label className="admin-field">
                    序号（可留空自动编号）
                    <input
                      value={readString(item, 'index')}
                      disabled={disabled}
                      onChange={(e) => updateMilestones(milestones.map((m, i) => i === idx ? { ...m, index: e.target.value } : m))}
                    />
                  </label>
                  <label className="admin-field">
                    小标题
                    <input
                      value={readString(item, 'label')}
                      disabled={disabled}
                      onChange={(e) => updateMilestones(milestones.map((m, i) => i === idx ? { ...m, label: e.target.value } : m))}
                    />
                  </label>
                  <label className="admin-field">
                    主色调变量
                    <input
                      value={readString(item, 'hue')}
                      placeholder="var(--hue-qt)"
                      disabled={disabled}
                      onChange={(e) => updateMilestones(milestones.map((m, i) => i === idx ? { ...m, hue: e.target.value } : m))}
                    />
                  </label>
                </div>
                <label className="admin-field">
                  内容文字
                  <textarea
                    rows={3}
                    value={readString(item, 'text')}
                    disabled={disabled}
                    onChange={(e) => updateMilestones(milestones.map((m, i) => i === idx ? { ...m, text: e.target.value } : m))}
                  />
                </label>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="admin-button admin-button--ghost admin-list-field__add"
            disabled={disabled}
            onClick={() => updateMilestones([...milestones, { index: String(milestones.length + 1).padStart(2, '0'), label: '新阶段', hue: 'var(--hue-qt)', text: '写下这一段经历' }])}
          >
            + 增加一条里程碑
          </button>
        </fieldset>

        <fieldset className="admin-list-field">
          <legend>技能 / 关注方向标签组</legend>
          <div className="admin-form-stack">
            {factGroups.map((group, idx) => (
              <div className="admin-nested-card" key={idx}>
                <div className="admin-nested-card__head">
                  <strong>分组 {String(idx + 1).padStart(2, '0')}</strong>
                  <button
                    type="button"
                    className="admin-button admin-button--ghost"
                    disabled={disabled}
                    onClick={() => updateFactGroups(factGroups.filter((_, i) => i !== idx))}
                  >
                    删除分组
                  </button>
                </div>
                <div className="admin-form-grid">
                  <label className="admin-field">
                    分组标题
                    <input
                      value={readString(group, 'term')}
                      disabled={disabled}
                      onChange={(e) => updateFactGroups(factGroups.map((g, i) => i === idx ? { ...g, term: e.target.value } : g))}
                    />
                  </label>
                  <label className="admin-field">
                    色调变量
                    <input
                      value={readString(group, 'hue')}
                      placeholder="var(--hue-cc)"
                      disabled={disabled}
                      onChange={(e) => updateFactGroups(factGroups.map((g, i) => i === idx ? { ...g, hue: e.target.value } : g))}
                    />
                  </label>
                </div>
                <StringListField
                  label={`${readString(group, 'term') || '分组'}标签`}
                  items={readStringArray(group, 'items')}
                  addLabel="增加标签"
                  disabled={disabled}
                  onChange={(nextItems) => updateFactGroups(factGroups.map((g, i) => i === idx ? { ...g, items: nextItems } : g))}
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            className="admin-button admin-button--ghost admin-list-field__add"
            disabled={disabled}
            onClick={() => updateFactGroups([...factGroups, { term: '新分组', hue: 'var(--hue-cc)', items: ['新标签'] }])}
          >
            + 增加技能标签组
          </button>
        </fieldset>
      </div>
    )
  }

  const renderSiteSettingsFields = () => {
    const channelMetas = Array.isArray(data.channelMetas) ? data.channelMetas.filter(isContentRecord) : []
    const contactLedes = isContentRecord(data.contactLedes) ? data.contactLedes : {}

    const updateChannelMeta = (channelId: string, patch: ContentRecord) => {
      const updated = channelMetas.map((m) => (m.id === channelId ? { ...m, ...patch } : m))
      updateField('channelMetas', updated)
    }

    return (
      <div className="admin-form-stack">
        <fieldset className="admin-list-field">
          <legend>顶部导航与门扉索引文案</legend>
          <div className="admin-form-stack">
            <div className="admin-form-grid">
              {textInput('站点署名（左上角 Logo）', 'brandName', { placeholder: 'Dai' })}
              {textInput('右上角索引按钮', 'portalButtonLabel', { placeholder: '门扉' })}
            </div>
            <div className="admin-form-grid">
              {textInput('索引页眉标', 'portalBrand', { placeholder: 'DBEXY.ME · INDEX' })}
              {textInput('索引页底部提示', 'portalHint')}
            </div>
            {textInput('索引页主标题', 'portalTitle')}
            {textInput('索引页副标题', 'portalSub')}
          </div>
        </fieldset>

        <fieldset className="admin-list-field">
          <legend>四频道名称与门扉简介</legend>
          <div className="admin-form-stack">
            {channelMetas.map((meta) => {
              const id = readString(meta, 'id')
              const chLabel = CHANNEL_LABELS[id] ?? id
              return (
                <div className="admin-nested-card" key={id}>
                  <div className="admin-nested-card__head">
                    <strong>{chLabel}频道（{id}）</strong>
                  </div>
                  <div className="admin-form-grid admin-form-grid--3">
                    <label className="admin-field">
                      序号
                      <input
                        value={readString(meta, 'index')}
                        disabled={disabled}
                        onChange={(e) => updateChannelMeta(id, { index: e.target.value })}
                      />
                    </label>
                    <label className="admin-field">
                      导航显示名
                      <input
                        value={readString(meta, 'label')}
                        disabled={disabled}
                        onChange={(e) => updateChannelMeta(id, { label: e.target.value })}
                      />
                    </label>
                  </div>
                  <label className="admin-field">
                    门扉索引描述
                    <input
                      value={readString(meta, 'portalDesc')}
                      disabled={disabled}
                      onChange={(e) => updateChannelMeta(id, { portalDesc: e.target.value })}
                    />
                  </label>
                </div>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="admin-list-field">
          <legend>联系卡片与页脚文案</legend>
          <div className="admin-form-stack">
            <div className="admin-form-grid">
              {textInput('联系板块标题', 'contactTitle', { placeholder: '联系' })}
              {textInput('联系邮箱', 'contactEmail')}
            </div>
            <div className="admin-form-grid admin-form-grid--3">
              {textInput('复制按钮文案', 'contactCopyLabel', { placeholder: '复制邮箱' })}
              {textInput('发信按钮文案', 'contactMailLabel', { placeholder: '写邮件' })}
              {textInput('GitHub 按钮文案', 'githubLabel')}
            </div>
            <div className="admin-form-grid">
              {textInput('GitHub 主页链接', 'githubUrl')}
              {textInput('本站源码链接', 'siteRepoUrl')}
            </div>
            <div className="admin-form-grid admin-form-grid--3">
              {textInput('页脚说明前缀', 'footerPrefix')}
              {textInput('本站源码文案', 'siteRepoLabel')}
              {textInput('重看开场按钮', 'replayLabel')}
            </div>
            <div className="admin-form-grid">
              {(['tech', 'life', 'study', 'thoughts'] as const).map((ch) => (
                <label className="admin-field" key={ch}>
                  {CHANNEL_LABELS[ch]}频道联系引导语
                  <input
                    value={typeof contactLedes[ch] === 'string' ? contactLedes[ch] : ''}
                    disabled={disabled}
                    onChange={(e) => updateField('contactLedes', { ...contactLedes, [ch]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          </div>
        </fieldset>
      </div>
    )
  }

  const renderFields = () => {
    switch (type) {
      case 'hero':
        return renderHeroFields()

      case 'tech_about':
        return renderTechAboutFields()

      case 'site_settings':
        return renderSiteSettingsFields()

      case 'life_moment':
        return (
          <div className="admin-form-stack">
            {textInput('标题', 'title')}
            <div className="admin-form-grid admin-form-grid--3">
              {textInput('分类', 'category', {
                placeholder: '可自由填写：日常 / 光影 / 旅行…',
                suggestions: ['日常', '光影', '城市', '旅行', '胶片'],
              })}
              {textInput('地点（可留空）', 'location')}
              {textInput('日期（可留空）', 'date', { placeholder: '2026-12' })}
            </div>
            {textareaInput('记录文字', 'excerpt', 4)}
            <VisualImageField
              title="切片照片"
              imageUrl={readString(data, 'image')}
              disabled={disabled}
              uploading={uploading}
              onUploadFile={(file) => onUploadAndBind(file)}
              onInvalidFile={onInvalidFile}
              onClear={() => onChange(setOptionalField(data, 'image', ''))}
            />
            <details className="admin-optional-fields">
              <summary>胶片暗室附加信息（片号 / EXIF / 底片色，可不填）</summary>
              <div className="admin-form-grid admin-form-grid--3">
                {textInput('片号', 'frameNo', { placeholder: '01A' })}
                {textInput('拍摄参数 / EXIF', 'exif', { placeholder: '35mm · f/2.0 · 1/250s' })}
                {textInput('底片氛围色（RGB）', 'accentTint', { placeholder: '232 168 96' })}
              </div>
            </details>
          </div>
        )

      case 'life_rhythm':
        return (
          <div className="admin-form-stack">
            {textInput('分组名称', 'label')}
            {listInput('标签列表', 'tags', '增加一个标签')}
            <details className="admin-optional-fields">
              <summary>色彩变量设置（可不改）</summary>
              {textInput('色调 CSS 变量', 'hueVar', { placeholder: '--hue-life', suggestions: ['--hue-life', '--hue-qt', '--hue-cc', '--hue-ds'] })}
            </details>
          </div>
        )

      case 'study_track':
        return (
          <div className="admin-form-stack">
            <div className="admin-form-grid">
              {textInput('主线标题', 'title')}
              {textInput('当前状态', 'status', {
                placeholder: '可自由填写：深入中 / 已成体系 / 持续补充…',
                suggestions: ['深入中', '已成体系', '持续补充', '计划中'],
              })}
            </div>
            {textareaInput('主线说明', 'summary', 4)}
            {listInput('核心主题', 'topics', '增加一个主题')}
            <details className="admin-optional-fields">
              <summary>序号与色调变量（可留空自动编号）</summary>
              <div className="admin-form-grid">
                {textInput('序号', 'num', { placeholder: '01' })}
                {textInput('色调 CSS 变量', 'hueVar', { placeholder: '--hue-study', suggestions: ['--hue-study', '--hue-cc', '--hue-ds', '--hue-qt'] })}
              </div>
            </details>
          </div>
        )

      case 'study_note':
        return (
          <div className="admin-form-stack">
            {textInput('标题', 'title')}
            <div className="admin-form-grid admin-form-grid--3">
              {textInput('内容分类', 'kind', {
                placeholder: '可自由填写：笔记 / 书单 / 摘要…',
                suggestions: ['笔记', '书单', '拆解', '摘录'],
              })}
              {textInput('主题标签（可留空）', 'topic')}
              {textInput('日期（可留空）', 'date', { placeholder: '2026-12' })}
            </div>
            {textareaInput('摘要', 'summary', 4)}
            {listInput('核心要点', 'takeaways', '增加一条要点', true)}
          </div>
        )

      case 'thought_essay':
        return (
          <div className="admin-form-stack">
            {textInput('随笔标题', 'title')}
            <div className="admin-form-grid">
              {textInput('主题', 'topic', {
                placeholder: '可自由填写：秩序 / 创作 / 慢行 / 随笔…',
                suggestions: ['秩序', '创作', '慢行', '日常'],
              })}
              {textInput('日期（可留空）', 'date', { placeholder: '2026-12' })}
            </div>
            {textareaInput('引子', 'lead', 3)}
            {listInput('正文段落', 'paragraphs', '增加一段正文', true)}
            <details className="admin-optional-fields">
              <summary>编号设置（留空按排序自动编号）</summary>
              {textInput('序号', 'num', { placeholder: '01' })}
            </details>
          </div>
        )

      case 'thought_fragment':
        return (
          <div className="admin-form-stack">
            {textareaInput('句摘正文', 'quote', 4)}
            <div className="admin-form-grid">
              {textInput('背景说明（可留空）', 'context')}
              {textInput('日期（可留空）', 'date', { placeholder: '2026-12' })}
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
              {textInput('仓库或项目链接（可留空）', 'link', { placeholder: 'https://github.com/...' })}
            </div>
            {textInput('一句话说明', 'what')}
            {textareaInput('技术难点与细节（可留空）', 'detail', 3)}
            {listInput('技术栈（可留空）', 'tech', '增加一项技术栈')}
            <VisualImageField
              title="项目截图"
              imageUrl={shotSrc}
              metaText={shotDims}
              altValue={shotAlt}
              showAlt
              disabled={disabled}
              uploading={uploading}
              onUploadFile={(file) => onUploadAndBind(file)}
              onInvalidFile={onInvalidFile}
              onChangeAlt={(alt) => updateProjectShot((current) => ({ ...current, alt }))}
              onClear={() => updateProjectShot(() => null)}
            />
            <details className="admin-optional-fields">
              <summary>版式、氛围色与互动演示设置</summary>
              <div className="admin-form-grid admin-form-grid--4">
                {selectInput('展示版式', 'layout', [
                  { value: 'split', label: '左右分栏（split）' },
                  { value: 'center', label: '居中展台（center）' },
                  { value: 'code', label: '代码面板（code）' },
                ], { fallback: 'split' })}
                {selectInput('互动演示组件', 'demo', [
                  { value: '', label: '无' },
                  { value: 'quicktranslate', label: 'QuickTranslate 竞速' },
                  { value: 'claude-gui', label: 'Claude Code GUI' },
                  { value: 'code-panel', label: '三路快排源码' },
                ], { optional: true })}
                {textInput('演示按钮文案', 'demoLabel', { placeholder: '如：试玩四路竞速', optional: true })}
                {textInput('主题色变量', 'hue', { placeholder: 'var(--hue-qt)', suggestions: ['var(--hue-qt)', 'var(--hue-cc)', 'var(--hue-ds)'] })}
              </div>
            </details>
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
