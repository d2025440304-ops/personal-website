import { STATIC_SITE_CONTENT, type ChannelHeroContent, type SiteContent } from '../data/siteContent'
import type { LifeMoment, LifeRhythmGroup } from '../data/life'
import type { StudyNote, StudyTrack } from '../data/study'
import type { ThoughtEssay, ThoughtFragment } from '../data/thoughts'
import type { Project, Shot } from '../data/projects'
import type { AboutFactGroup, AboutMilestone, EditableChannelMeta, SiteSettingsContent, TechAboutContent } from '../data/tech'

/**
 * 公开内容 API client。
 * 网络响应先过一层结构校验：后端/代理/缓存任何一层返回了形状不对的 JSON，
 * 都不会污染 React 渲染树，调用方继续使用静态兜底内容。
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || value === null || typeof value === 'string'
}

function isStringArray(value: unknown, allowEmpty = false): value is string[] {
  return (
    Array.isArray(value) &&
    (allowEmpty || value.length > 0) &&
    value.every((item) => typeof item === 'string' && item.length > 0)
  )
}

function isOptionalStringArray(value: unknown): value is string[] | undefined {
  return value === undefined || value === null || (Array.isArray(value) && value.every((item) => typeof item === 'string'))
}

function isHero(value: unknown): value is ChannelHeroContent {
  if (!isRecord(value)) return false
  if (!isStringArray(value.lines) || !isNonEmptyString(value.lede)) return false
  const optionalKeys = [
    'primaryLabel',
    'secondaryLabel',
    'kicker',
    'bgImage',
    'bgAlt',
    'avatarImage',
    'avatarCaption',
    'scrollHint',
    'dovesQuote',
    'dovesImage',
    'sectionTitle1',
    'sectionIntro1',
    'sectionTitle2',
    'sectionIntro2',
    'projectLinkLabel',
  ]
  return optionalKeys.every((key) => isOptionalString(value[key]))
}

function isLifeMoment(value: unknown): value is LifeMoment {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.excerpt) &&
    isOptionalString(value.frameNo) &&
    isOptionalString(value.date) &&
    isOptionalString(value.location) &&
    isOptionalString(value.category) &&
    isOptionalString(value.exif) &&
    isOptionalString(value.accentTint) &&
    isOptionalString(value.image)
  )
}

function isLifeRhythmGroup(value: unknown): value is LifeRhythmGroup {
  return (
    isRecord(value) &&
    isNonEmptyString(value.label) &&
    isOptionalString(value.hueVar) &&
    (isOptionalStringArray(value.tags) && Array.isArray(value.tags))
  )
}

function isStudyTrack(value: unknown): value is StudyTrack {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.summary) &&
    isOptionalString(value.num) &&
    isOptionalString(value.status) &&
    isOptionalString(value.hueVar) &&
    Array.isArray(value.topics) &&
    isOptionalStringArray(value.topics)
  )
}

function isStudyNote(value: unknown): value is StudyNote {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.summary) &&
    isOptionalString(value.kind) &&
    isOptionalString(value.date) &&
    isOptionalString(value.topic) &&
    Array.isArray(value.takeaways) &&
    isOptionalStringArray(value.takeaways)
  )
}

function isThoughtEssay(value: unknown): value is ThoughtEssay {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.lead) &&
    isOptionalString(value.num) &&
    isOptionalString(value.date) &&
    isOptionalString(value.topic) &&
    isStringArray(value.paragraphs)
  )
}

function isThoughtFragment(value: unknown): value is ThoughtFragment {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.quote) &&
    isOptionalString(value.context) &&
    isOptionalString(value.date)
  )
}

function isShot(value: unknown): value is Shot {
  return (
    isRecord(value) &&
    isNonEmptyString(value.src) &&
    typeof value.alt === 'string' &&
    typeof value.width === 'number' &&
    Number.isFinite(value.width) &&
    value.width > 0 &&
    typeof value.height === 'number' &&
    Number.isFinite(value.height) &&
    value.height > 0
  )
}

function isProject(value: unknown): value is Project {
  return (
    isRecord(value) &&
    isNonEmptyString(value.key) &&
    isNonEmptyString(value.name) &&
    isNonEmptyString(value.what) &&
    Array.isArray(value.tech) &&
    isOptionalStringArray(value.tech) &&
    isOptionalString(value.detail) &&
    isOptionalString(value.link) &&
    (value.layout === undefined || value.layout === null || value.layout === 'center' || value.layout === 'split' || value.layout === 'code') &&
    isOptionalString(value.hue) &&
    (value.shot === undefined || value.shot === null || isShot(value.shot)) &&
    (value.demo === undefined || value.demo === null || value.demo === '' || value.demo === 'quicktranslate' || value.demo === 'claude-gui' || value.demo === 'code-panel') &&
    isOptionalString(value.demoLabel) &&
    isOptionalString(value.video)
  )
}

function isMilestone(value: unknown): value is AboutMilestone {
  return (
    isRecord(value) &&
    isNonEmptyString(value.label) &&
    isNonEmptyString(value.text) &&
    isOptionalString(value.index) &&
    isOptionalString(value.hue)
  )
}

function isFactGroup(value: unknown): value is AboutFactGroup {
  return (
    isRecord(value) &&
    isNonEmptyString(value.term) &&
    isOptionalString(value.hue) &&
    Array.isArray(value.items) &&
    isOptionalStringArray(value.items)
  )
}

function isTechAbout(value: unknown): value is TechAboutContent {
  return (
    isRecord(value) &&
    isNonEmptyString(value.title) &&
    isOptionalString(value.lede) &&
    (value.milestones === undefined || (Array.isArray(value.milestones) && value.milestones.every(isMilestone))) &&
    (value.factGroups === undefined || (Array.isArray(value.factGroups) && value.factGroups.every(isFactGroup)))
  )
}

function isEditableChannelMeta(value: unknown): value is EditableChannelMeta {
  return (
    isRecord(value) &&
    (value.id === 'life' || value.id === 'study' || value.id === 'tech' || value.id === 'thoughts') &&
    isOptionalString(value.index) &&
    isOptionalString(value.label) &&
    isOptionalString(value.portalDesc) &&
    (value.sections === undefined ||
      (Array.isArray(value.sections) &&
        value.sections.every((s) => isRecord(s) && isNonEmptyString(s.id) && isNonEmptyString(s.label))))
  )
}

function isSiteSettings(value: unknown): value is Partial<SiteSettingsContent> {
  if (!isRecord(value)) return false
  if (!isNonEmptyString(value.brandName)) return false
  const stringKeys = [
    'portalButtonLabel',
    'portalBrand',
    'portalTitle',
    'portalSub',
    'portalHint',
    'contactTitle',
    'contactEmail',
    'contactCopyLabel',
    'contactMailLabel',
    'githubLabel',
    'githubUrl',
    'siteRepoLabel',
    'siteRepoUrl',
    'footerPrefix',
    'replayLabel',
    'portalSwitchLabel',
  ]
  if (!stringKeys.every((key) => isOptionalString(value[key]))) return false
  if (value.channelMetas !== undefined && (!Array.isArray(value.channelMetas) || !value.channelMetas.every(isEditableChannelMeta))) {
    return false
  }
  if (value.contactLedes !== undefined) {
    if (!isRecord(value.contactLedes)) return false
    for (const ch of ['life', 'study', 'thoughts', 'tech'] as const) {
      if (!isOptionalString(value.contactLedes[ch])) return false
    }
  }
  return true
}

function mergeHero(base: ChannelHeroContent, incoming: ChannelHeroContent): ChannelHeroContent {
  return { ...base, ...incoming }
}

function mergeSettings(incoming: Partial<SiteSettingsContent>): SiteSettingsContent {
  const base = STATIC_SITE_CONTENT.tech.settings
  return {
    ...base,
    ...incoming,
    channelMetas: incoming.channelMetas?.length
      ? base.channelMetas.map((fallbackMeta) => {
          const override = incoming.channelMetas?.find((item) => item.id === fallbackMeta.id)
          if (!override) return fallbackMeta
          return {
            ...fallbackMeta,
            ...override,
            sections: override.sections?.length ? override.sections : fallbackMeta.sections,
          }
        })
      : base.channelMetas,
    contactLedes: {
      ...base.contactLedes,
      ...(incoming.contactLedes ?? {}),
    },
  }
}

function arrayOf<T>(value: unknown, guard: (item: unknown) => item is T): T[] | null {
  return Array.isArray(value) && value.every(guard) ? value : null
}

/** 把未知 JSON 校验成前端可安全渲染的 SiteContent；任何一类核心内容不合格都整体拒绝。 */
export function parseSiteContent(payload: unknown): SiteContent | null {
  if (!isRecord(payload) || !isRecord(payload.channels)) return null
  const { life, study, thoughts, tech } = payload.channels
  if (!isRecord(life) || !isRecord(study) || !isRecord(thoughts) || !isRecord(tech)) return null

  if (!isHero(life.hero) || !isHero(study.hero) || !isHero(thoughts.hero)) return null

  const moments = arrayOf(life.moments, isLifeMoment)
  const rhythm = arrayOf(life.rhythm, isLifeRhythmGroup)
  const tracks = arrayOf(study.tracks, isStudyTrack)
  const notes = arrayOf(study.notes, isStudyNote)
  const essays = arrayOf(thoughts.essays, isThoughtEssay)
  const fragments = arrayOf(thoughts.fragments, isThoughtFragment)
  const projects = arrayOf(tech.projects, isProject)

  if (!moments || !rhythm || !tracks || !notes || !essays || !fragments || !projects) return null

  if (tech.hero !== undefined && tech.hero !== null && !isHero(tech.hero)) return null
  if (tech.about !== undefined && tech.about !== null && !isTechAbout(tech.about)) return null
  if (tech.settings !== undefined && tech.settings !== null && !isSiteSettings(tech.settings)) return null

  return {
    life: { hero: mergeHero(STATIC_SITE_CONTENT.life.hero, life.hero), moments, rhythm },
    study: { hero: mergeHero(STATIC_SITE_CONTENT.study.hero, study.hero), tracks, notes },
    thoughts: { hero: mergeHero(STATIC_SITE_CONTENT.thoughts.hero, thoughts.hero), essays, fragments },
    tech: {
      hero: tech.hero ? mergeHero(STATIC_SITE_CONTENT.tech.hero, tech.hero) : STATIC_SITE_CONTENT.tech.hero,
      about: tech.about
        ? {
            ...STATIC_SITE_CONTENT.tech.about,
            ...tech.about,
            milestones: tech.about.milestones ?? STATIC_SITE_CONTENT.tech.about.milestones,
            factGroups: tech.about.factGroups ?? STATIC_SITE_CONTENT.tech.about.factGroups,
          }
        : STATIC_SITE_CONTENT.tech.about,
      settings: tech.settings ? mergeSettings(tech.settings) : STATIC_SITE_CONTENT.tech.settings,
      projects,
    },
  }
}

/** 拉取公开内容；HTTP 错误和 schema 错误都统一抛给调用方兜底。 */
export async function fetchSiteContent(baseUrl: string, signal?: AbortSignal): Promise<SiteContent> {
  const normalized = baseUrl.replace(/\/+$/, '')
  const response = await fetch(`${normalized}/api/v1/public/content`, {
    cache: 'no-store',
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(`content api returned ${response.status}`)
  }
  const payload: unknown = await response.json()
  const parsed = parseSiteContent(payload)
  if (!parsed) {
    throw new Error('content api returned an invalid content shape')
  }
  return parsed
}
