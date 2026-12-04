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
  hero: '频道首屏',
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
    channel: 'life', type: 'hero', label: '生活 / 频道首屏',
    template: { lines: ['第一行', '第二行'], lede: '首屏导语', primaryLabel: '主按钮', secondaryLabel: '次按钮' },
  },
  {
    channel: 'life', type: 'life_moment', label: '生活 / 胶片切片',
    template: { id: 'new-moment', frameNo: '01A', date: '2026-12', location: '地点', category: '日常', title: '标题', excerpt: '记录文字', exif: '35mm · f/2.0 · 1/250s', accentTint: '232 168 96' },
  },
  {
    channel: 'life', type: 'life_rhythm', label: '生活 / 日常标签组',
    template: { label: '标签组', hueVar: '--hue-life', tags: ['标签'] },
  },
  {
    channel: 'study', type: 'hero', label: '学习 / 频道首屏',
    template: { lines: ['第一行', '第二行'], lede: '首屏导语', primaryLabel: '主按钮', secondaryLabel: '次按钮' },
  },
  {
    channel: 'study', type: 'study_track', label: '学习 / 学习主线',
    template: { id: 'new-track', num: '04', title: '主线标题', status: '持续补充', hueVar: '--hue-study', summary: '主线说明', topics: ['主题'] },
  },
  {
    channel: 'study', type: 'study_note', label: '学习 / 笔记或书单',
    template: { id: 'new-note', kind: '笔记', date: '2026-12', title: '标题', topic: '主题', summary: '摘要', takeaways: ['要点'] },
  },
  {
    channel: 'thoughts', type: 'hero', label: '感悟 / 频道首屏',
    template: { lines: ['第一行', '第二行'], lede: '首屏导语', primaryLabel: '主按钮', secondaryLabel: '次按钮' },
  },
  {
    channel: 'thoughts', type: 'thought_essay', label: '感悟 / 随笔札记',
    template: { id: 'new-essay', num: '05', date: '2026-12', topic: '秩序', title: '标题', lead: '引子', paragraphs: ['正文段落'] },
  },
  {
    channel: 'thoughts', type: 'thought_fragment', label: '感悟 / 句摘',
    template: { id: 'new-fragment', quote: '句子', context: '背景', date: '2026-12' },
  },
  {
    channel: 'tech', type: 'tech_project', label: '技术 / 项目档案',
    template: { key: 'new-project', name: '项目名', tech: ['Go'], what: '一句话说明', detail: '技术难点', link: 'https://github.com/', layout: 'code', hue: 'var(--hue-ds)', demo: 'code-panel' },
  },
]

export function typeLabel(channel: string, type: string) {
  return `${CHANNEL_LABELS[channel] ?? channel} / ${TYPE_LABELS[type] ?? type}`
}
