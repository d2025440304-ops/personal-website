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
  next[key] = value
  return next
}

export function syncIdentityWithSlug(type: string, slug: string, data: ContentRecord): ContentRecord {
  const next = cloneContentRecord(data)
  if (type === 'tech_project') {
    next.key = slug
    return next
  }
  if (type !== 'hero' && type !== 'life_rhythm' && type !== 'tech_about' && type !== 'site_settings') {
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

function cleanOptionalList(data: ContentRecord, key: string): string[] {
  const raw = data[key]
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

function requireNonEmptyList(data: ContentRecord, key: string, label: string): string[] {
  const cleaned = cleanOptionalList(data, key)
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
      requireNonEmptyText(data, 'lede', '首屏副标题导语')
      return data
    }
    case 'life_moment': {
      requireNonEmptyText(data, 'title', '标题')
      requireNonEmptyText(data, 'excerpt', '记录文字')
      if (readString(data, 'image').trim() === '') {
        delete data.image
      }
      return data
    }
    case 'life_rhythm': {
      requireNonEmptyText(data, 'label', '分组标签')
      data.tags = cleanOptionalList(data, 'tags')
      return data
    }
    case 'study_track': {
      requireNonEmptyText(data, 'title', '主线标题')
      requireNonEmptyText(data, 'summary', '主线说明')
      data.topics = cleanOptionalList(data, 'topics')
      return data
    }
    case 'study_note': {
      requireNonEmptyText(data, 'title', '标题')
      requireNonEmptyText(data, 'summary', '摘要')
      data.takeaways = cleanOptionalList(data, 'takeaways')
      return data
    }
    case 'thought_essay': {
      requireNonEmptyText(data, 'title', '标题')
      requireNonEmptyText(data, 'lead', '引子')
      data.paragraphs = requireNonEmptyList(data, 'paragraphs', '正文段落')
      return data
    }
    case 'thought_fragment': {
      requireNonEmptyText(data, 'quote', '句摘正文')
      return data
    }
    case 'tech_project': {
      requireNonEmptyText(data, 'name', '项目名称')
      requireNonEmptyText(data, 'what', '一句话说明')
      data.tech = cleanOptionalList(data, 'tech')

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
      }
      if ((demo === 'quicktranslate' || demo === 'claude-gui') && (!shot || !readString(data, 'demoLabel').trim())) {
        throw new Error('启用互动演示时，需要同时填写「演示按钮文案」并配置项目截图')
      }
      return data
    }
    case 'tech_about': {
      requireNonEmptyText(data, 'title', '板块标题')
      const milestones = Array.isArray(data.milestones) ? data.milestones : []
      data.milestones = milestones
        .filter(isContentRecord)
        .map((item) => ({
          index: readString(item, 'index').trim(),
          label: readString(item, 'label').trim(),
          hue: readString(item, 'hue').trim(),
          text: readString(item, 'text').trim(),
        }))
        .map((item) => {
          if (!item.label || !item.text) {
            throw new Error('每个里程碑都需要填写「小标题」和「内容文字」')
          }
          return item
        })

      const factGroups = Array.isArray(data.factGroups) ? data.factGroups : []
      data.factGroups = factGroups
        .filter(isContentRecord)
        .map((item) => ({
          term: readString(item, 'term').trim(),
          hue: readString(item, 'hue').trim(),
          items: cleanOptionalList(item, 'items'),
        }))
        .map((item) => {
          if (!item.term) {
            throw new Error('每个技能标签组都需要填写「分组名」')
          }
          return item
        })
      return data
    }
    case 'site_settings': {
      requireNonEmptyText(data, 'brandName', '站点左上角署名')
      return data
    }
    default:
      return data
  }
}
