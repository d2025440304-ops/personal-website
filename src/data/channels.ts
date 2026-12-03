export type ChannelId = 'life' | 'study' | 'tech' | 'thoughts'

export const CHANNEL_ORDER: ChannelId[] = ['life', 'study', 'tech', 'thoughts']

export type ChannelMeta = {
  id: ChannelId
  index: string
  label: string
  en: string
  hueVar: string
  portalDesc: string
  sections: { id: string; label: string }[]
}

export const CHANNELS: Record<ChannelId, ChannelMeta> = {
  life: {
    id: 'life',
    index: '01',
    label: '生活',
    en: 'LIFE',
    hueVar: '--hue-life',
    portalDesc: '胶片、街角和日常器物——不谈技术，只留光线。',
    sections: [
      { id: 'moments', label: '切片' },
      { id: 'rhythm', label: '日常' },
      { id: 'contact', label: '联系' },
    ],
  },
  study: {
    id: 'study',
    index: '02',
    label: '学习',
    en: 'STUDY',
    hueVar: '--hue-study',
    portalDesc: '操作系统、网络、算法：正在一条条啃的主线。',
    sections: [
      { id: 'tracks', label: '主线' },
      { id: 'notes', label: '笔记' },
      { id: 'contact', label: '联系' },
    ],
  },
  tech: {
    id: 'tech',
    index: '03',
    label: '技术',
    en: 'TECH',
    hueVar: '--hue-tech',
    portalDesc: '三个能点开试玩的仓库：翻译面板、桌面 GUI、C 手写数据结构。',
    sections: [
      { id: 'projects', label: '项目' },
      { id: 'about', label: '关于' },
      { id: 'contact', label: '联系' },
    ],
  },
  thoughts: {
    id: 'thoughts',
    index: '04',
    label: '感悟',
    en: 'THOUGHTS',
    hueVar: '--hue-thoughts',
    portalDesc: '写给自己的短札记，和一闪而过的句子。',
    sections: [
      { id: 'essays', label: '札记' },
      { id: 'fragments', label: '句摘' },
      { id: 'contact', label: '联系' },
    ],
  },
}

export function isChannelId(v: string | null | undefined): v is ChannelId {
  // 从 CHANNEL_ORDER 派生：新增频道只改一处，不会漏改这里导致 ?space= 静默失效
  return (CHANNEL_ORDER as readonly string[]).includes(v as string)
}
