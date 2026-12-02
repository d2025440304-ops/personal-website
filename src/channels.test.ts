import { describe, expect, it } from 'vitest'
import { CHANNELS, CHANNEL_ORDER, isChannelId } from './data/channels'

/**
 * 频道数据的结构不变量。
 * App / Nav / Portal / 各频道门都信任这些字段：id 唯一、章节锚点不重复、
 * 末章固定是「联系」（Nav 触底点亮逻辑依赖它）。改数据时这些断了会很难查。
 */

describe('channels：四频道结构', () => {
  it('CHANNEL_ORDER 恰好是四个频道，且与 CHANNELS 一一对应', () => {
    expect(CHANNEL_ORDER).toEqual(['life', 'study', 'tech', 'thoughts'])
    expect(new Set(CHANNEL_ORDER)).toEqual(new Set(Object.keys(CHANNELS)))
  })

  it('每个频道字段齐全', () => {
    for (const id of CHANNEL_ORDER) {
      const meta = CHANNELS[id]
      expect(meta.id, id).toBe(id)
      expect(meta.index, id).toMatch(/^\d{2}$/)
      expect(meta.label, id).toBeTruthy()
      expect(meta.en, id).toMatch(/^[A-Z]+$/)
      expect(meta.hueVar, id).toMatch(/^--hue-[a-z]+$/)
      expect(meta.portalDesc.length, id).toBeGreaterThan(0)
      expect(meta.gateTag.length, id).toBeGreaterThan(0)
      expect(meta.sections.length, id).toBeGreaterThan(0)
    }
  })

  it('章节锚点 id 不重复，末章固定是联系', () => {
    for (const id of CHANNEL_ORDER) {
      const ids = CHANNELS[id].sections.map((s) => s.id)
      expect(new Set(ids).size, id).toBe(ids.length)
      expect(ids[ids.length - 1], id).toBe('contact')
      for (const s of CHANNELS[id].sections) expect(s.label.length).toBeGreaterThan(0)
    }
  })
})

describe('isChannelId', () => {
  it('四个频道命中', () => {
    expect(isChannelId('life')).toBe(true)
    expect(isChannelId('study')).toBe(true)
    expect(isChannelId('tech')).toBe(true)
    expect(isChannelId('thoughts')).toBe(true)
  })

  it('其它值一律不命中（防 URL 参数注入奇怪频道）', () => {
    expect(isChannelId('tech.js')).toBe(false)
    expect(isChannelId('TECH')).toBe(false)
    expect(isChannelId('')).toBe(false)
    expect(isChannelId('projects')).toBe(false)
    expect(isChannelId(null)).toBe(false)
    expect(isChannelId(undefined)).toBe(false)
  })
})
