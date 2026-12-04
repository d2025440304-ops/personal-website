import type { ChannelHeroContent, SiteContent } from '../data/siteContent'
import type { LifeMoment, LifeRhythmGroup } from '../data/life'
import type { StudyNote, StudyTrack } from '../data/study'
import type { ThoughtEssay, ThoughtFragment } from '../data/thoughts'
import type { Project, Shot } from '../data/projects'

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

function isStringArray(value: unknown, allowEmpty = false): value is string[] {
  return Array.isArray(value) && (allowEmpty || value.length > 0) && value.every((item) => typeof item === 'string' && item.length > 0)
}

function isHero(value: unknown): value is ChannelHeroContent {
  return (
    isRecord(value) &&
    isStringArray(value.lines) &&
    isNonEmptyString(value.lede) &&
    isNonEmptyString(value.primaryLabel) &&
    isNonEmptyString(value.secondaryLabel)
  )
}

function isLifeMoment(value: unknown): value is LifeMoment {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.frameNo) &&
    isNonEmptyString(value.date) &&
    isNonEmptyString(value.location) &&
    (value.category === '光影' || value.category === '城市' || value.category === '日常') &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.excerpt) &&
    isNonEmptyString(value.exif) &&
    isNonEmptyString(value.accentTint) &&
    (value.image === undefined || isNonEmptyString(value.image))
  )
}

function isLifeRhythmGroup(value: unknown): value is LifeRhythmGroup {
  return isRecord(value) && isNonEmptyString(value.label) && isNonEmptyString(value.hueVar) && isStringArray(value.tags)
}

function isStudyTrack(value: unknown): value is StudyTrack {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.num) &&
    isNonEmptyString(value.title) &&
    (value.status === '深入中' || value.status === '已成体系' || value.status === '持续补充') &&
    isNonEmptyString(value.hueVar) &&
    isNonEmptyString(value.summary) &&
    isStringArray(value.topics)
  )
}

function isStudyNote(value: unknown): value is StudyNote {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    (value.kind === '笔记' || value.kind === '书单') &&
    isNonEmptyString(value.date) &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.topic) &&
    isNonEmptyString(value.summary) &&
    isStringArray(value.takeaways)
  )
}

function isThoughtEssay(value: unknown): value is ThoughtEssay {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.num) &&
    isNonEmptyString(value.date) &&
    (value.topic === '秩序' || value.topic === '创作' || value.topic === '慢行') &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.lead) &&
    isStringArray(value.paragraphs)
  )
}

function isThoughtFragment(value: unknown): value is ThoughtFragment {
  return isRecord(value) && isNonEmptyString(value.id) && isNonEmptyString(value.quote) && isNonEmptyString(value.context) && isNonEmptyString(value.date)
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
    isStringArray(value.tech) &&
    isNonEmptyString(value.what) &&
    isNonEmptyString(value.detail) &&
    isNonEmptyString(value.link) &&
    (value.layout === 'center' || value.layout === 'split' || value.layout === 'code') &&
    isNonEmptyString(value.hue) &&
    (value.shot === undefined || isShot(value.shot)) &&
    (value.demo === undefined || value.demo === 'quicktranslate' || value.demo === 'claude-gui' || value.demo === 'code-panel') &&
    (value.demoLabel === undefined || isNonEmptyString(value.demoLabel))
  )
}

function arrayOf<T>(value: unknown, guard: (item: unknown) => item is T): T[] | null {
  return Array.isArray(value) && value.every(guard) ? value : null
}

/** 把未知 JSON 校验成前端可安全渲染的 SiteContent；任何一类内容不合格都整体拒绝。 */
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

  return {
    life: { hero: life.hero, moments, rhythm },
    study: { hero: study.hero, tracks, notes },
    thoughts: { hero: thoughts.hero, essays, fragments },
    tech: { projects },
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
