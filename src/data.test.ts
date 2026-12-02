import { describe, expect, it } from 'vitest'
import {
  LIFE_CATEGORIES,
  LIFE_HERO,
  LIFE_MOMENTS,
  LIFE_RHYTHM,
  LIFE_GATE_FRAMES,
} from './data/life'
import {
  STUDY_GATE_GRAPH,
  STUDY_HERO,
  STUDY_NOTES,
  STUDY_TRACKS,
} from './data/study'
import {
  THOUGHTS_ESSAYS,
  THOUGHTS_FRAGMENTS,
  THOUGHTS_HERO,
  THOUGHTS_TOPICS,
} from './data/thoughts'

/**
 * 三份频道内容数据的结构校验。
 * 这些数据直接驱动视图渲染与筛选，坏了就是白屏或空列表；
 * 校验「id 唯一、枚举合法、每个筛选项至少有一条内容」这类
 * 视图测试发现不了的数据级问题。
 */

const unique = (xs: string[]) => new Set(xs).size === xs.length

describe('data/life：生活频道数据', () => {
  it('LIFE_MOMENTS：id 与帧号唯一、字段齐全、类别合法', () => {
    expect(LIFE_MOMENTS.length).toBeGreaterThan(0)
    expect(unique(LIFE_MOMENTS.map((m) => m.id))).toBe(true)
    expect(unique(LIFE_MOMENTS.map((m) => m.frameNo))).toBe(true)
    for (const m of LIFE_MOMENTS) {
      expect(m.category === '光影' || m.category === '城市' || m.category === '日常').toBe(true)
      for (const field of [m.date, m.location, m.title, m.excerpt, m.exif] as string[]) {
        expect(field.length).toBeGreaterThan(0)
      }
      // 底片主色是 RGB 三元组
      expect(m.accentTint).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/)
    }
  })

  it('每个筛选类别至少有一条切片（防筛出空集）', () => {
    for (const c of LIFE_CATEGORIES) {
      if (c === '全部') continue
      expect(LIFE_MOMENTS.some((m) => m.category === c)).toBe(true)
    }
  })

  it('LIFE_GATE_FRAMES：开场 4 帧底片齐全', () => {
    expect(LIFE_GATE_FRAMES).toHaveLength(4)
    expect(unique(LIFE_GATE_FRAMES.map((f) => f.frameNo))).toBe(true)
    for (const f of LIFE_GATE_FRAMES) {
      for (const field of [f.frameNo, f.date, f.place, f.title, f.exposure] as string[]) {
        expect(field.length).toBeGreaterThan(0)
      }
    }
  })

  it('LIFE_RHYTHM：三组日常坐标，标签非空且组内不重复', () => {
    expect(LIFE_RHYTHM.length).toBeGreaterThan(0)
    for (const g of LIFE_RHYTHM) {
      expect(g.label.length).toBeGreaterThan(0)
      expect(g.hueVar).toMatch(/^--hue-/)
      expect(g.tags.length).toBeGreaterThan(0)
      expect(unique(g.tags)).toBe(true)
    }
  })

  it('LIFE_HERO：首屏文案字段齐全', () => {
    expect(LIFE_HERO.lines.length).toBeGreaterThan(0)
    expect(LIFE_HERO.lede.length).toBeGreaterThan(0)
    expect(LIFE_HERO.primaryLabel.length).toBeGreaterThan(0)
    expect(LIFE_HERO.secondaryLabel.length).toBeGreaterThan(0)
  })
})

describe('data/study：学习频道数据', () => {
  it('STUDY_TRACKS：id 唯一、推进度 0–100、状态枚举合法', () => {
    expect(STUDY_TRACKS.length).toBeGreaterThan(0)
    expect(unique(STUDY_TRACKS.map((t) => t.id))).toBe(true)
    for (const t of STUDY_TRACKS) {
      expect(t.progress).toBeGreaterThanOrEqual(0)
      expect(t.progress).toBeLessThanOrEqual(100)
      expect(['深入中', '已成体系', '持续补充']).toContain(t.status)
      expect(t.hueVar).toMatch(/^--hue-/)
      expect(t.title.length).toBeGreaterThan(0)
      expect(t.topics.length).toBeGreaterThan(0)
    }
  })

  it('STUDY_NOTES：id 唯一、kind 枚举合法、要点非空', () => {
    expect(STUDY_NOTES.length).toBeGreaterThan(0)
    expect(unique(STUDY_NOTES.map((n) => n.id))).toBe(true)
    for (const n of STUDY_NOTES) {
      expect(['笔记', '书单']).toContain(n.kind)
      expect(n.title.length).toBeGreaterThan(0)
      expect(n.takeaways.length).toBeGreaterThan(0)
      for (const point of n.takeaways) expect(point.length).toBeGreaterThan(0)
    }
    // 「笔记」「书单」两个筛选项都有内容
    expect(STUDY_NOTES.some((n) => n.kind === '笔记')).toBe(true)
    expect(STUDY_NOTES.some((n) => n.kind === '书单')).toBe(true)
  })

  it('STUDY_GATE_GRAPH：开场 4 个知识簇，簇 id 唯一、子概念非空', () => {
    expect(STUDY_GATE_GRAPH).toHaveLength(4)
    expect(unique(STUDY_GATE_GRAPH.map((c) => c.id))).toBe(true)
    for (const c of STUDY_GATE_GRAPH) {
      expect(c.label.length).toBeGreaterThan(0)
      expect(c.sub.length).toBeGreaterThan(0)
      expect(c.nodes.length).toBeGreaterThan(0)
    }
  })

  it('STUDY_HERO：首屏文案字段齐全', () => {
    expect(STUDY_HERO.lines.length).toBeGreaterThan(0)
    expect(STUDY_HERO.lede.length).toBeGreaterThan(0)
    expect(STUDY_HERO.primaryLabel.length).toBeGreaterThan(0)
    expect(STUDY_HERO.secondaryLabel.length).toBeGreaterThan(0)
  })
})

describe('data/thoughts：感悟频道数据', () => {
  it('THOUGHTS_ESSAYS：id 唯一、主题枚举合法、每篇都有正文段落', () => {
    expect(THOUGHTS_ESSAYS.length).toBeGreaterThan(0)
    expect(unique(THOUGHTS_ESSAYS.map((e) => e.id))).toBe(true)
    for (const e of THOUGHTS_ESSAYS) {
      expect(['秩序', '创作', '慢行']).toContain(e.topic)
      expect(e.title.length).toBeGreaterThan(0)
      expect(e.lead.length).toBeGreaterThan(0)
      expect(e.paragraphs.length).toBeGreaterThan(0)
      for (const p of e.paragraphs) expect(p.length).toBeGreaterThan(0)
    }
  })

  it('每个筛选主题至少有一篇札记', () => {
    for (const t of THOUGHTS_TOPICS) {
      if (t === '全部') continue
      expect(THOUGHTS_ESSAYS.some((e) => e.topic === t)).toBe(true)
    }
  })

  it('THOUGHTS_FRAGMENTS：id 唯一、短句非空；前 4 条供给开场动画', () => {
    expect(THOUGHTS_FRAGMENTS.length).toBeGreaterThanOrEqual(4)
    expect(unique(THOUGHTS_FRAGMENTS.map((f) => f.id))).toBe(true)
    for (const f of THOUGHTS_FRAGMENTS) {
      expect(f.quote.length).toBeGreaterThan(0)
      expect(f.context.length).toBeGreaterThan(0)
      expect(f.date.length).toBeGreaterThan(0)
    }
  })

  it('THOUGHTS_HERO：首屏文案字段齐全', () => {
    expect(THOUGHTS_HERO.lines.length).toBeGreaterThan(0)
    expect(THOUGHTS_HERO.lede.length).toBeGreaterThan(0)
    expect(THOUGHTS_HERO.primaryLabel.length).toBeGreaterThan(0)
    expect(THOUGHTS_HERO.secondaryLabel.length).toBeGreaterThan(0)
  })
})

describe('三份 Hero 数据结构一致（ChannelHero 的 props 契约）', () => {
  it('lines / lede / primaryLabel / secondaryLabel 四字段齐全', () => {
    for (const hero of [LIFE_HERO, STUDY_HERO, THOUGHTS_HERO]) {
      expect(Object.keys(hero).sort()).toEqual(
        ['lede', 'lines', 'primaryLabel', 'secondaryLabel'].sort(),
      )
    }
  })
})
