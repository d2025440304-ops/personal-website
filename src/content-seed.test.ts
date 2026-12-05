import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LIFE_HERO, LIFE_MOMENTS, LIFE_RHYTHM } from './data/life'
import { STUDY_HERO, STUDY_NOTES, STUDY_TRACKS } from './data/study'
import { THOUGHTS_ESSAYS, THOUGHTS_FRAGMENTS, THOUGHTS_HERO } from './data/thoughts'
import { PROJECTS } from './data/projects'
import { SITE_SETTINGS, TECH_ABOUT, TECH_HERO } from './data/tech'

type SeedItem = {
  id: string
  channel: string
  type: string
  slug: string
  status: string
  sortOrder: number
  data: unknown
}

/** 防止静态兜底内容改了但数据库 seed 没重新导出，导致本地/API 首启内容不一致。 */
const seed = JSON.parse(readFileSync('server/internal/store/seeds/content.seed.json', 'utf8')) as { items: SeedItem[] }

function items(type: string) {
  return seed.items.filter((item) => item.type === type)
}

describe('server seed 与静态兜底内容一致性', () => {
  it('导出当前 36 条公开内容', () => {
    expect(seed.items).toHaveLength(36)
    expect(new Set(seed.items.map((item) => item.id)).size).toBe(36)
    for (const item of seed.items) {
      expect(item.status).toBe('published')
      expect(item.data).toBeTruthy()
    }
  })

  it('频道 hero 与全局配置与原始数据一致', () => {
    expect(seed.items.find((item) => item.id === 'life-hero')?.data).toEqual(LIFE_HERO)
    expect(seed.items.find((item) => item.id === 'study-hero')?.data).toEqual(STUDY_HERO)
    expect(seed.items.find((item) => item.id === 'thoughts-hero')?.data).toEqual(THOUGHTS_HERO)
    expect(seed.items.find((item) => item.id === 'tech-hero')?.data).toEqual(TECH_HERO)
    expect(seed.items.find((item) => item.id === 'tech-about')?.data).toEqual(TECH_ABOUT)
    expect(seed.items.find((item) => item.id === 'tech-settings')?.data).toEqual(SITE_SETTINGS)
  })

  it('各类条目数量和数据一致', () => {
    expect(items('life_moment').map((item) => item.data)).toEqual(LIFE_MOMENTS)
    expect(items('life_rhythm').map((item) => item.data)).toEqual(LIFE_RHYTHM)
    expect(items('study_track').map((item) => item.data)).toEqual(STUDY_TRACKS)
    expect(items('study_note').map((item) => item.data)).toEqual(STUDY_NOTES)
    expect(items('thought_essay').map((item) => item.data)).toEqual(THOUGHTS_ESSAYS)
    expect(items('thought_fragment').map((item) => item.data)).toEqual(THOUGHTS_FRAGMENTS)
    expect(items('tech_project').map((item) => item.data)).toEqual(PROJECTS)
  })
})
