import { LIFE_HERO, LIFE_MOMENTS, LIFE_RHYTHM, type LifeMoment, type LifeRhythmGroup } from './life'
import { STUDY_HERO, STUDY_NOTES, STUDY_TRACKS, type StudyNote, type StudyTrack } from './study'
import { THOUGHTS_ESSAYS, THOUGHTS_FRAGMENTS, THOUGHTS_HERO, type ThoughtEssay, type ThoughtFragment } from './thoughts'
import { PROJECTS, type Project } from './projects'
import {
  SITE_SETTINGS,
  TECH_ABOUT,
  TECH_HERO,
  type SiteSettingsContent,
  type TechAboutContent,
} from './tech'

/** 四个频道共用的首屏文案与背景配置 */
export type ChannelHeroContent = {
  kicker?: string
  lines: string[]
  lede: string
  primaryLabel?: string
  secondaryLabel?: string
  bgImage?: string
  bgAlt?: string
  avatarImage?: string
  avatarCaption?: string
  scrollHint?: string
  dovesQuote?: string
  dovesImage?: string
  sectionTitle1?: string
  sectionIntro1?: string
  sectionTitle2?: string
  sectionIntro2?: string
  projectLinkLabel?: string
}

/** 公开站点当前支持运行时替换的内容；布局、互动演示与视觉系统仍由代码控制。 */
export type SiteContent = {
  life: {
    hero: ChannelHeroContent
    moments: LifeMoment[]
    rhythm: LifeRhythmGroup[]
  }
  study: {
    hero: ChannelHeroContent
    tracks: StudyTrack[]
    notes: StudyNote[]
  }
  thoughts: {
    hero: ChannelHeroContent
    essays: ThoughtEssay[]
    fragments: ThoughtFragment[]
  }
  tech: {
    hero: ChannelHeroContent
    about: TechAboutContent
    settings: SiteSettingsContent
    projects: Project[]
  }
}

/** API 不可用时的静态兜底内容；它与数据库 seed 同源。 */
export const STATIC_SITE_CONTENT: SiteContent = {
  life: {
    hero: LIFE_HERO,
    moments: LIFE_MOMENTS,
    rhythm: LIFE_RHYTHM,
  },
  study: {
    hero: STUDY_HERO,
    tracks: STUDY_TRACKS,
    notes: STUDY_NOTES,
  },
  thoughts: {
    hero: THOUGHTS_HERO,
    essays: THOUGHTS_ESSAYS,
    fragments: THOUGHTS_FRAGMENTS,
  },
  tech: {
    hero: TECH_HERO,
    about: TECH_ABOUT,
    settings: SITE_SETTINGS,
    projects: PROJECTS,
  },
}
