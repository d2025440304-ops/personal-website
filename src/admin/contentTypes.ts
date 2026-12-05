import { SITE_SETTINGS, TECH_ABOUT, TECH_HERO } from '../data/tech'

/** 后台可创建的内容类型；模板只提供合法初始结构，用户保存前仍可编辑。 */
export type ContentTypeOption = {
  channel: string
  type: string
  label: string
  template: Record<string, unknown>
}

export const CHANNEL_LABELS: Record<string, string> = {
  life: '生活',
  study: '学习',
  thoughts: '感悟',
  tech: '技术',
}

export const TYPE_LABELS: Record<string, string> = {
  hero: '首屏与板块文案',
  tech_about: '关于与技术栈',
  site_settings: '全局导航与联系',
  life_moment: '胶片切片',
  life_rhythm: '日常标签组',
  study_track: '学习主线',
  study_note: '笔记 / 书单',
  thought_essay: '随笔札记',
  thought_fragment: '句摘',
  tech_project: '项目档案',
}

export const CONTENT_TYPE_OPTIONS: ContentTypeOption[] = [
  {
    channel: 'tech',
    type: 'hero',
    label: '技术 / 首屏与背景图',
    template: TECH_HERO,
  },
  {
    channel: 'tech',
    type: 'tech_project',
    label: '技术 / 项目档案',
    template: {
      key: 'new-project',
      name: '新项目',
      tech: ['TypeScript'],
      what: '一句话说明这是什么工具',
      detail: '',
      link: 'https://github.com/',
      layout: 'split',
      hue: 'var(--hue-qt)',
    },
  },
  {
    channel: 'tech',
    type: 'tech_about',
    label: '技术 / 关于与技术栈',
    template: TECH_ABOUT,
  },
  {
    channel: 'tech',
    type: 'site_settings',
    label: '全站 / 导航与联系文案',
    template: SITE_SETTINGS,
  },
  {
    channel: 'life',
    type: 'hero',
    label: '生活 / 首屏与背景图',
    template: { lines: ['第一行标题', '第二行标题'], lede: '首屏副标题导语', primaryLabel: '看切片', secondaryLabel: '日常坐标' },
  },
  {
    channel: 'life',
    type: 'life_moment',
    label: '生活 / 胶片切片',
    template: { id: 'new-moment', category: '日常', location: '', title: '新切片标题', excerpt: '写下当时的画面或感受', date: '2026-12' },
  },
  {
    channel: 'life',
    type: 'life_rhythm',
    label: '生活 / 日常标签组',
    template: { label: '新标签组', hueVar: '--hue-life', tags: ['关键词'] },
  },
  {
    channel: 'study',
    type: 'hero',
    label: '学习 / 首屏与背景图',
    template: { lines: ['第一行标题', '第二行标题'], lede: '首屏副标题导语', primaryLabel: '看主线', secondaryLabel: '笔记与书单' },
  },
  {
    channel: 'study',
    type: 'study_track',
    label: '学习 / 学习主线',
    template: { id: 'new-track', title: '新学习主线', status: '推进中', summary: '主线说明', topics: ['主题'] },
  },
  {
    channel: 'study',
    type: 'study_note',
    label: '学习 / 笔记或书单',
    template: { id: 'new-note', kind: '笔记', date: '2026-12', title: '标题', topic: '主题', summary: '摘要', takeaways: ['核心要点'] },
  },
  {
    channel: 'thoughts',
    type: 'hero',
    label: '感悟 / 首屏与背景图',
    template: { lines: ['第一行标题', '第二行标题'], lede: '首屏副标题导语', primaryLabel: '读札记', secondaryLabel: '看句摘' },
  },
  {
    channel: 'thoughts',
    type: 'thought_essay',
    label: '感悟 / 随笔札记',
    template: { id: 'new-essay', date: '2026-12', topic: '随笔', title: '标题', lead: '引子', paragraphs: ['正文段落'] },
  },
  {
    channel: 'thoughts',
    type: 'thought_fragment',
    label: '感悟 / 句摘',
    template: { id: 'new-fragment', quote: '一句话或一段摘录', context: '', date: '' },
  },
]

export function typeLabel(channel: string, type: string) {
  return `${CHANNEL_LABELS[channel] ?? channel} / ${TYPE_LABELS[type] ?? type}`
}
