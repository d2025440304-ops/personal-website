import type { AdminContentItem } from '../api/admin'
import type { ChannelId } from '../data/channels'
import type { LifeMoment, LifeRhythmGroup } from '../data/life'
import type { Project, Shot } from '../data/projects'
import { STATIC_SITE_CONTENT, type ChannelHeroContent, type SiteContent } from '../data/siteContent'
import type { StudyNote, StudyTrack } from '../data/study'
import type { AboutFactGroup, AboutMilestone, EditableChannelMeta, SiteSettingsContent, TechAboutContent } from '../data/tech'
import type { ThoughtEssay, ThoughtFragment } from '../data/thoughts'
import type { InlineTarget } from '../components/inlineEditContext'
import { cloneContentRecord, isContentRecord, readString, type ContentRecord } from './contentFormState'

export function isHeroDataSafe(value: ContentRecord): Partial<ChannelHeroContent> {
  const str = (key: string) => (typeof value[key] === 'string' ? value[key] : undefined)
  const rawLines = Array.isArray(value.lines)
    ? value.lines.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : undefined
  return {
    ...(str('kicker') !== undefined ? { kicker: str('kicker') } : {}),
    ...(rawLines && rawLines.length > 0 ? { lines: rawLines } : {}),
    ...(str('lede') !== undefined ? { lede: str('lede') } : {}),
    ...(str('primaryLabel') !== undefined ? { primaryLabel: str('primaryLabel') } : {}),
    ...(str('secondaryLabel') !== undefined ? { secondaryLabel: str('secondaryLabel') } : {}),
    ...(str('bgImage') !== undefined ? { bgImage: str('bgImage') } : {}),
    ...(str('bgAlt') !== undefined ? { bgAlt: str('bgAlt') } : {}),
    ...(str('avatarImage') !== undefined ? { avatarImage: str('avatarImage') } : {}),
    ...(str('avatarCaption') !== undefined ? { avatarCaption: str('avatarCaption') } : {}),
    ...(str('scrollHint') !== undefined ? { scrollHint: str('scrollHint') } : {}),
    ...(str('dovesQuote') !== undefined ? { dovesQuote: str('dovesQuote') } : {}),
    ...(str('dovesImage') !== undefined ? { dovesImage: str('dovesImage') } : {}),
    ...(str('sectionTitle1') !== undefined ? { sectionTitle1: str('sectionTitle1') } : {}),
    ...(str('sectionIntro1') !== undefined ? { sectionIntro1: str('sectionIntro1') } : {}),
    ...(str('sectionTitle2') !== undefined ? { sectionTitle2: str('sectionTitle2') } : {}),
    ...(str('sectionIntro2') !== undefined ? { sectionIntro2: str('sectionIntro2') } : {}),
    ...(str('projectLinkLabel') !== undefined ? { projectLinkLabel: str('projectLinkLabel') } : {}),
  }
}

function cleanStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
}

function toShot(value: unknown): Shot | undefined {
  if (!isContentRecord(value)) return undefined
  const src = readString(value, 'src').trim()
  if (!src) return undefined
  const width = typeof value.width === 'number' && value.width > 0 ? value.width : 1024
  const height = typeof value.height === 'number' && value.height > 0 ? value.height : 720
  return {
    src,
    alt: readString(value, 'alt'),
    width,
    height,
  }
}

function toProject(raw: ContentRecord, fallbackKey: string): Project {
  const layout = raw.layout === 'center' || raw.layout === 'split' || raw.layout === 'code' ? raw.layout : 'split'
  const demo =
    raw.demo === 'quicktranslate' || raw.demo === 'claude-gui' || raw.demo === 'code-panel'
      ? raw.demo
      : undefined
  return {
    key: readString(raw, 'key') || fallbackKey,
    name: readString(raw, 'name') || fallbackKey,
    tech: cleanStrings(raw.tech),
    what: readString(raw, 'what'),
    detail: readString(raw, 'detail'),
    link: readString(raw, 'link'),
    layout,
    hue: readString(raw, 'hue') || 'var(--hue-qt)',
    shot: toShot(raw.shot),
    demo,
    demoLabel: readString(raw, 'demoLabel') || undefined,
  }
}

function toAbout(raw: ContentRecord): TechAboutContent {
  const base = STATIC_SITE_CONTENT.tech.about
  const milestones: AboutMilestone[] = Array.isArray(raw.milestones)
    ? raw.milestones.filter(isContentRecord).map((m, idx) => ({
        index: readString(m, 'index') || String(idx + 1).padStart(2, '0'),
        label: readString(m, 'label') || '阶段',
        hue: readString(m, 'hue') || 'var(--hue-qt)',
        text: readString(m, 'text'),
      }))
    : base.milestones
  const factGroups: AboutFactGroup[] = Array.isArray(raw.factGroups)
    ? raw.factGroups.filter(isContentRecord).map((g) => ({
        term: readString(g, 'term') || '分组',
        hue: readString(g, 'hue') || 'var(--hue-cc)',
        items: cleanStrings(g.items),
      }))
    : base.factGroups
  return {
    title: readString(raw, 'title') || base.title,
    lede: typeof raw.lede === 'string' ? raw.lede : base.lede,
    milestones,
    factGroups,
  }
}

function toSettings(raw: ContentRecord): SiteSettingsContent {
  const base = STATIC_SITE_CONTENT.tech.settings
  const strOr = (key: string, fallback: string) => (typeof raw[key] === 'string' ? raw[key] : fallback)
  const rawMetas = Array.isArray(raw.channelMetas)
    ? raw.channelMetas.filter(isContentRecord)
    : []
  const channelMetas: EditableChannelMeta[] = base.channelMetas.map((fallbackMeta) => {
    const found = rawMetas.find((item) => item.id === fallbackMeta.id)
    if (!found) return fallbackMeta
    const sections = Array.isArray(found.sections)
      ? found.sections
          .filter(isContentRecord)
          .map((sec) => ({ id: readString(sec, 'id'), label: readString(sec, 'label') }))
          .filter((sec) => sec.id && sec.label)
      : fallbackMeta.sections
    return {
      id: fallbackMeta.id,
      index: readString(found, 'index') || fallbackMeta.index,
      label: readString(found, 'label') || fallbackMeta.label,
      portalDesc: typeof found.portalDesc === 'string' ? found.portalDesc : fallbackMeta.portalDesc,
      sections: sections.length > 0 ? sections : fallbackMeta.sections,
    }
  })

  const rawLedes = isContentRecord(raw.contactLedes) ? raw.contactLedes : {}
  const contactLedes: Record<ChannelId, string> = {
    life: typeof rawLedes.life === 'string' ? rawLedes.life : base.contactLedes.life,
    study: typeof rawLedes.study === 'string' ? rawLedes.study : base.contactLedes.study,
    thoughts: typeof rawLedes.thoughts === 'string' ? rawLedes.thoughts : base.contactLedes.thoughts,
    tech: typeof rawLedes.tech === 'string' ? rawLedes.tech : base.contactLedes.tech,
  }

  return {
    brandName: strOr('brandName', base.brandName) || base.brandName,
    portalButtonLabel: strOr('portalButtonLabel', base.portalButtonLabel),
    portalBrand: strOr('portalBrand', base.portalBrand),
    portalTitle: strOr('portalTitle', base.portalTitle),
    portalSub: strOr('portalSub', base.portalSub),
    portalHint: strOr('portalHint', base.portalHint),
    channelMetas,
    contactTitle: strOr('contactTitle', base.contactTitle),
    contactEmail: strOr('contactEmail', base.contactEmail),
    contactCopyLabel: strOr('contactCopyLabel', base.contactCopyLabel),
    contactMailLabel: strOr('contactMailLabel', base.contactMailLabel),
    githubLabel: strOr('githubLabel', base.githubLabel),
    githubUrl: strOr('githubUrl', base.githubUrl),
    siteRepoLabel: strOr('siteRepoLabel', base.siteRepoLabel),
    siteRepoUrl: strOr('siteRepoUrl', base.siteRepoUrl),
    footerPrefix: strOr('footerPrefix', base.footerPrefix),
    replayLabel: strOr('replayLabel', base.replayLabel),
    portalSwitchLabel: strOr('portalSwitchLabel', base.portalSwitchLabel),
    contactLedes,
  }
}

export type DraftOverride = {
  slug: string
  sortOrder: number
  data: ContentRecord
}

/**
 * 在内容列表中定位画布上的可编辑元素对应的后端条目。
 */
export function resolveInlineTarget(
  items: AdminContentItem[],
  target: InlineTarget,
  overrides: Record<string, DraftOverride> = {},
): AdminContentItem | null {
  if (target.kind === 'singleton') {
    return items.find((item) => item.channel === target.channel && item.type === target.type) ?? null
  }
  if (target.kind === 'slug') {
    return (
      items.find((item) => {
        if (item.channel !== target.channel || item.type !== target.type) return false
        const effSlug = overrides[item.id]?.slug ?? item.draftSlug ?? item.slug
        if (effSlug === target.slug) return true
        const effData = overrides[item.id]?.data ?? item.draftData ?? item.data
        if (isContentRecord(effData)) {
          return effData.id === target.slug || effData.key === target.slug
        }
        return false
      }) ?? null
    )
  }
  const matching = items
    .filter((item) => item.channel === target.channel && item.type === target.type && (item.status === 'published' || Boolean(overrides[item.id])))
    .sort((a, b) => {
      const sa = overrides[a.id]?.sortOrder ?? a.sortOrder
      const sb = overrides[b.id]?.sortOrder ?? b.sortOrder
      return sa - sb || a.slug.localeCompare(b.slug)
    })
  return matching[target.index] ?? null
}

/**
 * 把后台内容列表 + 所有实时改动（draftOverrides）合成为完整 SiteContent；
 * 画布上显示已发布条目及当前已激活的草稿改动，未发布的新改写会即时出现在页面上。
 */
export function buildCanvasSiteContent(
  items: AdminContentItem[],
  overrides: Record<string, DraftOverride>,
  visibleExtraIds: ReadonlySet<string> = new Set(),
): SiteContent {
  const base = STATIC_SITE_CONTENT
  const ordered = [...items]
    .filter((item) => item.status === 'published' || Boolean(overrides[item.id]) || visibleExtraIds.has(item.id))
    .sort((a, b) => {
      const sortA = overrides[a.id]?.sortOrder ?? a.sortOrder
      const sortB = overrides[b.id]?.sortOrder ?? b.sortOrder
      return sortA - sortB || a.slug.localeCompare(b.slug)
    })

  let lifeHero = base.life.hero
  let studyHero = base.study.hero
  let thoughtsHero = base.thoughts.hero
  let techHero = base.tech.hero
  let techAbout = base.tech.about
  let settings = base.tech.settings

  const moments: LifeMoment[] = []
  const rhythm: LifeRhythmGroup[] = []
  const tracks: StudyTrack[] = []
  const notes: StudyNote[] = []
  const essays: ThoughtEssay[] = []
  const fragments: ThoughtFragment[] = []
  const projects: Project[] = []

  for (const item of ordered) {
    const raw = overrides[item.id]
      ? cloneContentRecord(overrides[item.id].data)
      : cloneContentRecord(item.data)
    const key = `${item.channel}/${item.type}`

    switch (key) {
      case 'life/hero':
        lifeHero = { ...base.life.hero, ...isHeroDataSafe(raw) }
        break
      case 'life/life_moment':
        moments.push({
          id: readString(raw, 'id') || item.slug,
          frameNo: readString(raw, 'frameNo'),
          date: readString(raw, 'date'),
          location: readString(raw, 'location'),
          category: readString(raw, 'category'),
          title: readString(raw, 'title') || '未命名切片',
          excerpt: readString(raw, 'excerpt'),
          exif: readString(raw, 'exif'),
          accentTint: readString(raw, 'accentTint') || '143 182 213',
          image: readString(raw, 'image') || undefined,
        })
        break
      case 'life/life_rhythm':
        rhythm.push({
          label: readString(raw, 'label') || '日常',
          hueVar: readString(raw, 'hueVar') || '--hue-life',
          tags: cleanStrings(raw.tags),
        })
        break
      case 'study/hero':
        studyHero = { ...base.study.hero, ...isHeroDataSafe(raw) }
        break
      case 'study/study_track':
        tracks.push({
          id: readString(raw, 'id') || item.slug,
          num: readString(raw, 'num'),
          title: readString(raw, 'title') || '未命名主线',
          status: readString(raw, 'status'),
          hueVar: readString(raw, 'hueVar') || '--hue-study',
          summary: readString(raw, 'summary'),
          topics: cleanStrings(raw.topics),
        })
        break
      case 'study/study_note':
        notes.push({
          id: readString(raw, 'id') || item.slug,
          kind: readString(raw, 'kind'),
          date: readString(raw, 'date'),
          title: readString(raw, 'title') || '未命名笔记',
          topic: readString(raw, 'topic'),
          summary: readString(raw, 'summary'),
          takeaways: cleanStrings(raw.takeaways),
        })
        break
      case 'thoughts/hero':
        thoughtsHero = { ...base.thoughts.hero, ...isHeroDataSafe(raw) }
        break
      case 'thoughts/thought_essay':
        essays.push({
          id: readString(raw, 'id') || item.slug,
          num: readString(raw, 'num'),
          date: readString(raw, 'date'),
          topic: readString(raw, 'topic'),
          title: readString(raw, 'title') || '未命名札记',
          lead: readString(raw, 'lead'),
          paragraphs: cleanStrings(raw.paragraphs),
        })
        break
      case 'thoughts/thought_fragment':
        fragments.push({
          id: readString(raw, 'id') || item.slug,
          quote: readString(raw, 'quote') || '…',
          context: readString(raw, 'context'),
          date: readString(raw, 'date'),
        })
        break
      case 'tech/hero':
        techHero = { ...base.tech.hero, ...isHeroDataSafe(raw) }
        break
      case 'tech/tech_about':
        techAbout = toAbout(raw)
        break
      case 'tech/site_settings':
        settings = toSettings(raw)
        break
      case 'tech/tech_project':
        projects.push(toProject(raw, item.slug))
        break
    }
  }

  return {
    life: { hero: lifeHero, moments, rhythm },
    study: { hero: studyHero, tracks, notes },
    thoughts: { hero: thoughtsHero, essays, fragments },
    tech: { hero: techHero, about: techAbout, settings, projects },
  }
}

/**
 * 兼容旧单条叠加签名：把后台内容列表 + 当前正在编辑的实时表单状态合成为完整 SiteContent。
 */
export function buildPreviewSiteContent(
  items: AdminContentItem[],
  selected: AdminContentItem | null,
  draftData: ContentRecord,
  draftSortOrder?: string,
): SiteContent {
  const overrides: Record<string, DraftOverride> = {}
  if (selected) {
    const parsedSort = draftSortOrder !== undefined && !Number.isNaN(Number(draftSortOrder))
      ? Number(draftSortOrder)
      : selected.sortOrder
    overrides[selected.id] = {
      slug: selected.draftSlug ?? selected.slug,
      sortOrder: parsedSort,
      data: draftData,
    }
  }
  return buildCanvasSiteContent(items, overrides)
}
