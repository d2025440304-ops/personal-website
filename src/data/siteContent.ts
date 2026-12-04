import { LIFE_HERO, LIFE_MOMENTS, LIFE_RHYTHM, type LifeMoment, type LifeRhythmGroup } from './life'
import { STUDY_HERO, STUDY_NOTES, STUDY_TRACKS, type StudyNote, type StudyTrack } from './study'
import { THOUGHTS_ESSAYS, THOUGHTS_FRAGMENTS, THOUGHTS_HERO, type ThoughtEssay, type ThoughtFragment } from './thoughts'
import { PROJECTS, type Project } from './projects'

/** 非技术频道共用首屏文案结构 */
export type ChannelHeroContent = {
  lines: string[]
  lede: string
  primaryLabel: string
  secondaryLabel: string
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
    projects: PROJECTS,
  },
}
