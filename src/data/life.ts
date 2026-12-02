/**
 * 「生活」频道内容数据
 * --------------------------------------------
 * 使用说明：
 *   日后想新增或修改生活记录，只需要直接编辑本文件里的数组即可：
 *   - LIFE_MOMENTS：每条代表一张暗室胶片切片；若填入 image（如 '/photos/xxx.jpg' 或 import 的图片），
 *     卡片和放大弹窗会自动显示真实照片，不填则以暗室底片构图呈现。
 *   - LIFE_RHYTHM：三组日常偏好标签（最近常听 / 城市角落 / 日常器物）。
 *   - LIFE_GATE_FRAMES：进入「生活」频道前播放的暗室胶片开场里的 4 帧底片。
 */

export const LIFE_HERO = {
  lines: ['写代码之外，', '把走过的地方、常听的声音', '和桌上的日常留下来。'],
  lede: '这里不是摄影作品墙，只是生活侧的备忘：散步、唱片、器物，以及那些让节奏慢下来的片刻。',
  primaryLabel: '看切片',
  secondaryLabel: '日常坐标',
}

export const LIFE_CATEGORIES = ['全部', '光影', '城市', '日常'] as const
export type LifeCategory = (typeof LIFE_CATEGORIES)[number]

export type LifeMoment = {
  id: string
  frameNo: string
  source: string
  category: Exclude<LifeCategory, '全部'>
  title: string
  excerpt: string
  note: string
  /** 底片主色调（RGB 三元组），用于未放图时的暗室氛围构图 */
  accentTint: string
  /** 预留真实照片地址；填入后自动替换为照片展示 */
  image?: string
}

export const LIFE_MOMENTS: LifeMoment[] = [
  {
    id: 'rooftop-cover',
    frameNo: '01',
    source: 'Asen 专辑视觉',
    category: '光影',
    title: '人和楼体之间，留出一片天',
    excerpt: '人物落在建筑的边缘，左侧的蓝天和云把视线带向画面之外。这里记录的是构图与留白，不是我的亲历。',
    note: '蓝天 / 建筑 / 留白',
    accentTint: '92 137 171',
    image: '/images/asen-rooftop.webp',
  },
  {
    id: 'doves-cover',
    frameNo: '02',
    source: 'Asen 专辑视觉',
    category: '城市',
    title: '黑场里，两只鸽子朝不同距离飞',
    excerpt: '画面几乎没有背景信息，大小两只白鸽只靠方向和比例建立远近。黑色留白让视线停在飞行本身。',
    note: '黑场 / 飞行 / 远近',
    accentTint: '190 196 204',
    image: '/images/asen-doves.webp',
  },
  {
    id: 'live-cover',
    frameNo: '03',
    source: 'Asen 现场影像',
    category: '日常',
    title: '台上与台下，共用一束光',
    excerpt: '黑白现场图里，台上的人物与举起的手挤进同一块亮部。小尺寸保留颗粒，不把它放大成背景。',
    note: '黑白 / 现场 / 颗粒',
    accentTint: '145 151 159',
    image: '/images/asen-live.webp',
  },
]

export type LifeRhythmGroup = {
  label: string
  hueVar: string
  tags: string[]
}

export const LIFE_RHYTHM: LifeRhythmGroup[] = [
  {
    label: '最近常听',
    hueVar: '--hue-life',
    tags: ['Asen'],
  },
  {
    label: '偏爱的画面',
    hueVar: '--hue-cc',
    tags: ['城市高处', '黑场留白', '黑白现场'],
  },
  {
    label: '这组影像',
    hueVar: '--hue-ds',
    tags: ['专辑视觉', '构图参考', '不借用经历'],
  },
]

export type LifeGateFrame = {
  frameNo: string
  title: string
  note: string
}

export const LIFE_GATE_FRAMES: LifeGateFrame[] = [
  {
    frameNo: '01',
    title: '天台与蓝天',
    note: '建筑 / 留白 / 远景',
  },
  {
    frameNo: '02',
    title: '黑场与白鸽',
    note: '方向 / 远近 / 留白',
  },
  {
    frameNo: '03',
    title: '台上的一束光',
    note: '黑白 / 人群 / 颗粒',
  },
  {
    frameNo: '04',
    title: '个人头像',
    note: '直闪 / 肖像 / 暖色',
  },
]
