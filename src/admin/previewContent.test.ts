import { describe, expect, it } from 'vitest'
import type { AdminContentItem } from '../api/admin'
import { SITE_SETTINGS, TECH_ABOUT, TECH_HERO } from '../data/tech'
import { buildCanvasSiteContent, buildPreviewSiteContent, resolveInlineTarget } from './previewContent'

function makeItem(partial: Partial<AdminContentItem> & Pick<AdminContentItem, 'id' | 'channel' | 'type' | 'slug' | 'data'>): AdminContentItem {
  return {
    status: 'published',
    sortOrder: 1,
    version: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...partial,
  }
}

describe('buildPreviewSiteContent', () => {
  it('将已发布条目与当前正在编辑的实时草稿合成为完整 SiteContent', () => {
    const heroItem = makeItem({
      id: 'tech-hero',
      channel: 'tech',
      type: 'hero',
      slug: 'hero',
      data: TECH_HERO,
    })
    const aboutItem = makeItem({
      id: 'tech-about',
      channel: 'tech',
      type: 'tech_about',
      slug: 'about',
      data: TECH_ABOUT,
    })
    const settingsItem = makeItem({
      id: 'tech-settings',
      channel: 'tech',
      type: 'site_settings',
      slug: 'settings',
      data: SITE_SETTINGS,
    })
    const draftMoment = makeItem({
      id: 'life-moment-draft',
      channel: 'life',
      type: 'life_moment',
      slug: 'draft-1',
      status: 'draft',
      sortOrder: 2,
      data: { id: 'draft-1', category: '夜行', title: '草稿切片', excerpt: '还没发布' },
    })
    const hiddenDraft = makeItem({
      id: 'life-moment-hidden',
      channel: 'life',
      type: 'life_moment',
      slug: 'hidden-1',
      status: 'draft',
      sortOrder: 3,
      data: { id: 'hidden-1', category: '城市', title: '不该泄露的未选中草稿', excerpt: 'x' },
    })

    const preview = buildPreviewSiteContent(
      [heroItem, aboutItem, settingsItem, draftMoment, hiddenDraft],
      draftMoment,
      { id: 'draft-1', category: '夜行', title: '实时输入标题', excerpt: '实时改写正文中' },
      '1',
    )

    expect(preview.life.moments).toHaveLength(1)
    expect(preview.life.moments[0].title).toBe('实时输入标题')
    expect(preview.tech.hero.lines).toEqual(TECH_HERO.lines)
    expect(preview.tech.about.title).toBe(TECH_ABOUT.title)
    expect(preview.tech.settings.brandName).toBe(SITE_SETTINGS.brandName)
  })

  it('支持实时修改 tech/hero 背景图、关于与全站设置', () => {
    const heroItem = makeItem({ id: 'tech-hero', channel: 'tech', type: 'hero', slug: 'hero', data: TECH_HERO })
    const previewHero = buildPreviewSiteContent([heroItem], heroItem, {
      ...TECH_HERO,
      bgImage: 'https://cdn.example/sky.webp',
      dovesQuote: '自定义过渡语',
    })
    expect(previewHero.tech.hero.bgImage).toBe('https://cdn.example/sky.webp')
    expect(previewHero.tech.hero.dovesQuote).toBe('自定义过渡语')

    const aboutItem = makeItem({ id: 'tech-about', channel: 'tech', type: 'tech_about', slug: 'about', data: TECH_ABOUT })
    const previewAbout = buildPreviewSiteContent([aboutItem], aboutItem, {
      title: '关于我自己',
      milestones: [{ label: '阶段', text: '重写 macOS 文案' }],
      factGroups: [{ term: '常用', items: ['Rust'] }],
    })
    expect(previewAbout.tech.about.title).toBe('关于我自己')
    expect(previewAbout.tech.about.milestones[0].text).toBe('重写 macOS 文案')

    const settingsItem = makeItem({ id: 'tech-settings', channel: 'tech', type: 'site_settings', slug: 'settings', data: SITE_SETTINGS })
    const previewSettings = buildPreviewSiteContent([settingsItem], settingsItem, {
      ...SITE_SETTINGS,
      brandName: 'Dai.Dev',
      contactLedes: { ...SITE_SETTINGS.contactLedes, tech: '直接发邮件吧' },
    })
    expect(previewSettings.tech.settings.brandName).toBe('Dai.Dev')
    expect(previewSettings.tech.settings.contactLedes.tech).toBe('直接发邮件吧')

    const allChannelItems: AdminContentItem[] = [
      makeItem({ id: 'life-hero', channel: 'life', type: 'hero', slug: 'hero', data: { lines: ['L1'], lede: 'Lede', bgImage: 'https://cdn/life.webp' } }),
      makeItem({ id: 'life-r1', channel: 'life', type: 'life_rhythm', slug: 'r1', data: { label: '音乐', tags: ['Jazz'] } }),
      makeItem({ id: 'study-hero', channel: 'study', type: 'hero', slug: 'hero', data: { lines: ['S1'], lede: 'SLede' } }),
      makeItem({ id: 'study-t1', channel: 'study', type: 'study_track', slug: 't1', data: { id: 't1', title: 'OS', summary: 'S', topics: ['VM'] } }),
      makeItem({ id: 'study-n1', channel: 'study', type: 'study_note', slug: 'n1', data: { id: 'n1', title: 'Note', summary: 'NS', takeaways: ['T1'] } }),
      makeItem({ id: 'th-hero', channel: 'thoughts', type: 'hero', slug: 'hero', data: { lines: ['T1'], lede: 'TLede' } }),
      makeItem({ id: 'th-e1', channel: 'thoughts', type: 'thought_essay', slug: 'e1', data: { id: 'e1', title: 'Essay', lead: 'L', paragraphs: ['P1'] } }),
      makeItem({ id: 'th-f1', channel: 'thoughts', type: 'thought_fragment', slug: 'f1', data: { id: 'f1', quote: 'Q' } }),
      makeItem({
        id: 'tech-p1',
        channel: 'tech',
        type: 'tech_project',
        slug: 'p1',
        data: { key: 'p1', name: 'P1', what: 'W', shot: { src: 'https://cdn/p1.webp', alt: 'shot', width: 800, height: 600 } },
      }),
    ]
    const full = buildPreviewSiteContent(allChannelItems, null, {})
    expect(full.life.hero.bgImage).toBe('https://cdn/life.webp')
    expect(full.life.rhythm[0].label).toBe('音乐')
    expect(full.study.tracks[0].title).toBe('OS')
    expect(full.study.notes[0].title).toBe('Note')
    expect(full.thoughts.essays[0].title).toBe('Essay')
    expect(full.thoughts.fragments[0].quote).toBe('Q')
    expect(full.tech.projects[0].shot?.src).toBe('https://cdn/p1.webp')
  })

  it('resolveInlineTarget 支持定位 singleton、slug 与 index 目标', () => {
    const list: AdminContentItem[] = [
      makeItem({ id: 'tech-hero', channel: 'tech', type: 'hero', slug: 'hero', sortOrder: 0, data: TECH_HERO }),
      makeItem({ id: 'life-m1', channel: 'life', type: 'life_moment', slug: 'm1', sortOrder: 1, data: { id: 'm1', title: 'S', excerpt: 'E' } }),
      makeItem({ id: 'life-r1', channel: 'life', type: 'life_rhythm', slug: 'r1', sortOrder: 2, data: { label: '音乐', tags: ['A'] } }),
    ]
    expect(resolveInlineTarget(list, { kind: 'singleton', channel: 'tech', type: 'hero' })?.id).toBe('tech-hero')
    expect(resolveInlineTarget(list, { kind: 'slug', channel: 'life', type: 'life_moment', slug: 'm1' })?.id).toBe('life-m1')
    expect(resolveInlineTarget(list, { kind: 'index', channel: 'life', type: 'life_rhythm', index: 0 })?.id).toBe('life-r1')

    const canvas = buildCanvasSiteContent(list, {
      'tech-hero': { slug: 'hero', sortOrder: 0, data: { ...TECH_HERO, lede: '直接画布覆盖' } },
    })
    expect(canvas.tech.hero.lede).toBe('直接画布覆盖')
  })
})
