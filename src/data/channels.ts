export type ChannelId = 'life' | 'study' | 'tech' | 'thoughts'

export const CHANNEL_ORDER: ChannelId[] = ['life', 'study', 'tech', 'thoughts']

export type ChannelMeta = {
  id: ChannelId
  index: string
  label: string
  en: string
  hueVar: string
  portalDesc: string
  gateTag: string
  sections: { id: string; label: string }[]
}

export const CHANNELS: Record<ChannelId, ChannelMeta> = {
  life: {
    id: 'life',
    index: '01',
    label: '生活',
    en: 'LIFE',
    hueVar: '--hue-life',
    portalDesc: '散步、唱片、器物和几张生活切片；不是作品墙，是节奏慢下来的那一侧。',
    gateTag: '暗室胶片曝光',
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
    portalDesc: '操作系统、网络与数据结构的长期主线，配上真正读过、写过的验证笔记。',
    gateTag: '知识脉络点亮',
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
    portalDesc: '三个公开仓库：macOS 翻译面板、Claude Code 桌面界面和 C 数据结构练习，附可交互演示。',
    gateTag: 'SHA-256 区块挖矿',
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
    portalDesc: '关于工具、节奏和做东西方法的短随笔；写给自己，也留给以后校准。',
    gateTag: '光波涟漪凝聚',
    sections: [
      { id: 'essays', label: '札记' },
      { id: 'fragments', label: '句摘' },
      { id: 'contact', label: '联系' },
    ],
  },
}

export function isChannelId(v: string | null | undefined): v is ChannelId {
  return v === 'life' || v === 'study' || v === 'tech' || v === 'thoughts'
}
