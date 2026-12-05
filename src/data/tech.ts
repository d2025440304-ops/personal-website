import { CHANNELS, CHANNEL_ORDER, type ChannelId } from './channels'

export type AboutMilestone = {
  index?: string
  label: string
  hue?: string
  text: string
}

export type AboutFactGroup = {
  term: string
  hue?: string
  items: string[]
}

export type TechAboutContent = {
  title: string
  lede?: string
  milestones: AboutMilestone[]
  factGroups: AboutFactGroup[]
}

export type EditableChannelMeta = {
  id: ChannelId
  index: string
  label: string
  portalDesc: string
  sections: { id: string; label: string }[]
}

export type SiteSettingsContent = {
  brandName: string
  portalButtonLabel: string
  portalBrand: string
  portalTitle: string
  portalSub: string
  portalHint: string
  channelMetas: EditableChannelMeta[]
  contactTitle: string
  contactEmail: string
  contactCopyLabel: string
  contactMailLabel: string
  githubLabel: string
  githubUrl: string
  siteRepoLabel: string
  siteRepoUrl: string
  footerPrefix: string
  replayLabel: string
  portalSwitchLabel: string
  contactLedes: Record<ChannelId, string>
}

export const TECH_HERO = {
  kicker: 'Dai · 大一 · 后端方向',
  lines: ['楼顶的天空很宽，', '楼下的代码很长。'],
  lede: '我是 Dai，大一，后端方向。用 C 手写数据结构，用 Swift 写每天在用的小工具。',
  primaryLabel: '看项目',
  secondaryLabel: '联系我',
  bgImage: '',
  bgAlt: '',
  avatarImage: '',
  avatarCaption: 'C / C++ · macOS',
  scrollHint: '向下',
  dovesQuote: '往下，是把东西做出来的记录。',
  dovesImage: '',
  sectionTitle1: '项目',
  sectionIntro1: '三个仓库，从 C 到 Swift 到 TypeScript——难点写在每条里，能点开试玩。',
  projectLinkLabel: '在 GitHub 查看源码',
}

export const TECH_ABOUT: TechAboutContent = {
  title: '关于',
  lede: '',
  milestones: [
    {
      index: '01',
      label: '起步',
      hue: 'var(--hue-ds)',
      text: '从 C 起步：课本上的数据结构一个个手写、配测试跑通——后面所有项目的地基。',
    },
    {
      index: '02',
      label: '工具',
      hue: 'var(--hue-qt)',
      text: '做了两个自己每天在用的东西：macOS 热键翻译，和给 Claude Code 套的桌面界面。',
    },
    {
      index: '03',
      label: '当下',
      hue: 'var(--hue-cc)',
      text: '正在补计算机基础和 C++ 工程化，备考蓝桥杯。这个网站也是练手作品。',
    },
  ],
  factGroups: [
    {
      term: '写过的语言',
      hue: 'var(--hue-ds)',
      items: ['C', 'C++', 'Swift', 'TypeScript'],
    },
    {
      term: '常用技术栈',
      hue: 'var(--hue-cc)',
      items: ['Git', 'Linux', 'GDB', 'CMake', 'Electron', 'React', 'SQLite'],
    },
    {
      term: '正在学',
      hue: 'var(--hue-qt)',
      items: ['数据结构与算法', '操作系统', '计算机网络', 'C++ 工程化'],
    },
  ],
}

export const SITE_SETTINGS: SiteSettingsContent = {
  brandName: 'Dai',
  portalButtonLabel: '门扉',
  portalBrand: 'DBEXY.ME · INDEX',
  portalTitle: '选一扇门，走进不同的角落',
  portalSub: '四个频道，各有各的开场。先走哪扇，你说了算。',
  portalHint: '点一行进入，或按数字键 1–4 快速切换',
  channelMetas: CHANNEL_ORDER.map((id) => ({
    id,
    index: CHANNELS[id].index,
    label: CHANNELS[id].label,
    portalDesc: CHANNELS[id].portalDesc,
    sections: CHANNELS[id].sections.map((section) => ({ ...section })),
  })),
  contactTitle: '联系',
  contactEmail: 'd2025440304@gmail.com',
  contactCopyLabel: '复制邮箱',
  contactMailLabel: '写邮件',
  githubLabel: 'GitHub @d2025440304-ops',
  githubUrl: 'https://github.com/d2025440304-ops',
  siteRepoLabel: '本站源码在 GitHub',
  siteRepoUrl: 'https://github.com/d2025440304-ops/personal-website',
  footerPrefix: '用 React 和 Vite 构建，',
  replayLabel: '重看开场',
  portalSwitchLabel: '切换门扉',
  contactLedes: {
    life: '聊胶片、散步路线，或者随便打个招呼——写邮件最快。',
    study: '想交流系统底层、学习路线或书单，写邮件最快。',
    tech: '聊项目和代码——写邮件最快。',
    thoughts: '如果某段话刚好引起共鸣，或者只是打个招呼，写邮件最快。',
  },
}
