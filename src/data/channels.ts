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
    portalDesc: '街角、光线和日常器物——不谈技术，只留画面。',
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
    portalDesc: '操作系统、网络、算法：正在一条条啃通的主线。',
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
    portalDesc: '三个能直接点开试玩的仓库：翻译面板、桌面 GUI、C 数据结构。',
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
    portalDesc: '写给自己的短札和零碎判断，不讲大道理。',
    gateTag: '光波涟漪凝聚',
    sections: [
      { id: 'essays', label: '札记' },
      { id: 'fragments', label: '句摘' },
      { id: 'contact', label: '联系' },
    ],
  },
}

/** 判断外部输入是否是合法频道 id，防止 URL 参数写入未知状态 */
export function isChannelId(v: string | null | undefined): v is ChannelId {
  return v === 'life' || v === 'study' || v === 'tech' || v === 'thoughts'
}
