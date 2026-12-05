/** 可视化内容表单的数据辅助与本地校验；负责与后端 schema 保持一致，避免用户直接手写 JSON。 */

export type ContentRecord = Record<string, unknown>

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export function isContentRecord(value: unknown): value is ContentRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function cloneContentRecord(value: unknown): ContentRecord {
  if (!isContentRecord(value)) return {}
  return JSON.parse(JSON.stringify(value)) as ContentRecord
}

export function readString(data: ContentRecord, key: string): string {
  const value = data[key]
  return typeof value === 'string' ? value : ''
}

export function readStringArray(data: ContentRecord, key: string): string[] {
  const value = data[key]
  if (!Array.isArray(value)) return ['']
  const strings = value.filter((item): item is string => typeof item === 'string')
  return strings.length > 0 ? strings : ['']
}

export function setOptionalField(data: ContentRecord, key: string, value: string): ContentRecord {
  const next = cloneContentRecord(data)
  if (value.trim() === '') {
    delete next[key]
  } else {
    next[key] = value
  }
  return next
}

export function syncIdentityWithSlug(type: string, slug: string, data: ContentRecord): ContentRecord {
  const next = cloneContentRecord(data)
  if (type === 'tech_project') {
    next.key = slug
    return next
  }
  if (type !== 'hero' && type !== 'life_rhythm') {
    next.id = slug
  }
  return next
}

export function serializeContent(data: ContentRecord): string {
  return JSON.stringify(data, null, 2)
}

export function isSupportedImageFile(file: File): boolean {
  if (ACCEPTED_IMAGE_TYPES.includes(file.type as (typeof ACCEPTED_IMAGE_TYPES)[number])) {
    return true
  }
  return /\.(jpe?g|png|webp)$/i.test(file.name)
}

function requireNonEmptyText(data: ContentRecord, key: string, label: string) {
  if (readString(data, key).trim() === '') {
    throw new Error(`「${label}」不能为空`)
  }
}

function requireNonEmptyList(data: ContentRecord, key: string, label: string): string[] {
  const raw = data[key]
  if (!Array.isArray(raw)) throw new Error(`「${label}」至少需要保留一项`)
  const cleaned = raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
  if (cleaned.length === 0) {
    throw new Error(`「${label}」至少需要填写一条有效内容`)
  }
  return cleaned
}

/** 提交前整理空行并做本地中文校验，尽量在发起网络请求前给出清楚反馈。 */
export function prepareContentForSave(type: string, slug: string, rawData: ContentRecord): ContentRecord {
  const trimmedSlug = slug.trim()
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(trimmedSlug)) {
    throw new Error('slug 只能包含小写字母、数字和连字符（-），且不能以连字符开头')
  }

  const data = syncIdentityWithSlug(type, trimmedSlug, rawData)

  switch (type) {
    case 'hero': {
      data.lines = requireNonEmptyList(data, 'lines', '首屏分行文案')
      requireNonEmptyText(data, 'lede', '首屏导语')
      requireNonEmptyText(data, 'primaryLabel', '主按钮文案')
      requireNonEmptyText(data, 'secondaryLabel', '次按钮文案')
      return data
    }
    case 'life_moment': {
      for (const [key, label] of [
        ['title', '标题'],
        ['frameNo', '片号'],
        ['date', '日期'],
        ['location', '地点'],
        ['category', '分类'],
        ['excerpt', '记录文字'],
        ['exif', '拍摄参数 / EXIF'],
        ['accentTint', '底片色调 RGB'],
      ] as const) {
        requireNonEmptyText(data, key, label)
      }
      if (readString(data, 'image').trim() === '') {
        delete data.image
      }
      return data
    }
    case 'life_rhythm': {
      requireNonEmptyText(data, 'label', '分组标签')
      requireNonEmptyText(data, 'hueVar', '色调变量')
      data.tags = requireNonEmptyList(data, 'tags', '标签列表')
      return data
    }
    case 'study_track': {
      for (const [key, label] of [
        ['num', '序号'],
        ['title', '主线标题'],
        ['status', '当前状态'],
        ['hueVar', '色调变量'],
        ['summary', '主线说明'],
      ] as const) {
        requireNonEmptyText(data, key, label)
      }
      data.topics = requireNonEmptyList(data, 'topics', '核心主题')
      return data
    }
    case 'study_note': {
      for (const [key, label] of [
        ['kind', '类型'],
        ['date', '日期'],
        ['title', '标题'],
        ['topic', '主题标签'],
        ['summary', '摘要'],
      ] as const) {
        requireNonEmptyText(data, key, label)
      }
      data.takeaways = requireNonEmptyList(data, 'takeaways', '核心要点')
      return data
    }
    case 'thought_essay': {
      for (const [key, label] of [
        ['num', '序号'],
        ['date', '日期'],
        ['topic', '主题'],
        ['title', '标题'],
        ['lead', '引子'],
      ] as const) {
        requireNonEmptyText(data, key, label)
      }
      data.paragraphs = requireNonEmptyList(data, 'paragraphs', '正文段落')
      return data
    }
    case 'thought_fragment': {
      for (const [key, label] of [
        ['quote', '句摘正文'],
        ['context', '背景说明'],
        ['date', '日期'],
      ] as const) {
        requireNonEmptyText(data, key, label)
      }
      return data
    }
    case 'tech_project': {
      for (const [key, label] of [
        ['name', '项目名称'],
        ['what', '一句话说明'],
        ['detail', '技术难点与细节'],
        ['link', '仓库或项目链接'],
        ['layout', '展示版式'],
        ['hue', '主题色变量'],
      ] as const) {
        requireNonEmptyText(data, key, label)
      }
      data.tech = requireNonEmptyList(data, 'tech', '技术栈')

      const demo = readString(data, 'demo').trim()
      if (!demo) {
        delete data.demo
      } else {
        data.demo = demo
      }
      if (readString(data, 'demoLabel').trim() === '') {
        delete data.demoLabel
      }

      const shot = isContentRecord(data.shot) ? data.shot : null
      if (shot) {
        requireNonEmptyText(shot, 'src', '项目截图地址')
        requireNonEmptyText(shot, 'alt', '项目截图替代文本')
      } else if (demo !== 'code-panel') {
        throw new Error('非代码演示类的项目需要配一张项目截图')
      }
      if ((demo === 'quicktranslate' || demo === 'claude-gui') && (!shot || !readString(data, 'demoLabel').trim())) {
        throw new Error('启用互动演示时，需要同时填写「演示按钮文案」并配置项目截图')
      }
      return data
    }
    default:
      return data
  }
}
