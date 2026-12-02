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
    portalDesc: '写代码之外拍到的东西。',
    gateTag: '暗室胶片',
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
    portalDesc: '正在啃的底层，和啃完的记录。',
    gateTag: '知识脉络',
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
    portalDesc: '三个仓库，都能点开试玩。',
    gateTag: 'SHA-256 挖矿',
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
    portalDesc: '写给自己看的短句和札记。',
    gateTag: '光波涟漪',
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
