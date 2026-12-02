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
  lines: ['写代码之外，', '把光线、街角和日常，', '洗成几格暗室底片。'],
  lede: '这里不谈性能和架构，只留住走路时抬起头看到的瞬间、常听的唱片和桌边器物。',
  primaryLabel: '看切片',
  secondaryLabel: '日常坐标',
}

export const LIFE_CATEGORIES = ['全部', '光影', '城市', '日常'] as const
export type LifeCategory = (typeof LIFE_CATEGORIES)[number]

export type LifeMoment = {
  id: string
  frameNo: string
  date: string
  location: string
  category: Exclude<LifeCategory, '全部'>
  title: string
  excerpt: string
  exif: string
  /** 底片主色调（RGB 三元组），用于未放图时的暗室氛围构图 */
  accentTint: string
  /** 预留真实照片地址；填入后自动替换为照片展示 */
  image?: string
}

export const LIFE_MOMENTS: LifeMoment[] = [
  {
    id: 'sunset-overpass',
    frameNo: '09A',
    date: '2026-10',
    location: '晚高峰天桥',
    category: '光影',
    title: '五点半的逆光与车流尾灯',
    excerpt: '下课穿过天桥时太阳刚压到楼宇边缘，玻璃幕墙把整条街道染成暖琥珀色，脚步不自觉慢了半拍。',
    exif: '35mm · f/2.0 · 1/250s',
    accentTint: '232 168 96',
  },
  {
    id: 'late-convenience',
    frameNo: '14A',
    date: '2026-09',
    location: '街角便利店',
    category: '城市',
    title: '零点后的冷白灯箱',
    excerpt: '写完一个模块下楼买热美式，整条街只剩便利店玻璃窗亮着，把湿漉漉的柏油路切出一条亮边。',
    exif: '50mm · f/1.8 · 1/60s',
    accentTint: '124 186 218',
  },
  {
    id: 'rainy-desk',
    frameNo: '21A',
    date: '2026-08',
    location: '书桌窗台',
    category: '日常',
    title: '雨天台灯与半杯手冲',
    excerpt: '雨点敲在窗框上的时候最适合安静看点闲书，浅烘豆子凉了一半，桌面只有台灯那一圈暖光。',
    exif: '28mm · f/2.8 · 1/80s',
    accentTint: '214 152 108',
  },
  {
    id: 'harbor-ferry',
    frameNo: '27A',
    date: '2026-06',
    location: '海边渡口',
    category: '光影',
    title: '退潮后留在礁石上的反光',
    excerpt: '傍晚风很大，水面被吹成细碎的银箔，远处的轮渡鸣笛拖得很长，像把时间拉宽了一点。',
    exif: '35mm · f/4.0 · 1/500s',
    accentTint: '188 164 218',
  },
  {
    id: 'old-alley',
    frameNo: '32A',
    date: '2026-05',
    location: '老街巷口',
    category: '城市',
    title: '梧桐树影落在砖墙上的下午',
    excerpt: '没有目的地的散步总能撞见安静的小院，三点钟的树影斜着爬上斑驳灰墙，风一吹就晃起来。',
    exif: '40mm · f/2.0 · 1/320s',
    accentTint: '206 176 116',
  },
  {
    id: 'film-rolls',
    frameNo: '36A',
    date: '2026-03',
    location: '桌角托盘',
    category: '日常',
    title: '待冲洗的几卷负片与旧耳机',
    excerpt: '把零碎的周末装进塑料暗盒里，等攒够三四卷再一起送去冲洗，留一点延迟满足的期待。',
    exif: '35mm · f/2.8 · 1/100s',
    accentTint: '164 178 214',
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
    tags: ['Post-Rock', 'Ambient Piano', 'City Pop', 'Lo-Fi Beats'],
  },
  {
    label: '城市角落',
    hueVar: '--hue-cc',
    tags: ['傍晚天桥', '24h 书店', '江边步道', '老街咖啡馆'],
  },
  {
    label: '日常器物',
    hueVar: '--hue-ds',
    tags: ['35mm 定焦', '机械键盘', '手冲壶', '方格笔记本'],
  },
]

export type LifeGateFrame = {
  frameNo: string
  date: string
  place: string
  title: string
  exposure: string
}

export const LIFE_GATE_FRAMES: LifeGateFrame[] = [
  {
    frameNo: '09A',
    date: '2026-10',
    place: '晚高峰天桥',
    title: '五点半的逆光与车流尾灯',
    exposure: '35mm · f/2.0 · 1/250s',
  },
  {
    frameNo: '14A',
    date: '2026-09',
    place: '街角便利店',
    title: '零点后的冷白灯箱',
    exposure: '50mm · f/1.8 · 1/60s',
  },
  {
    frameNo: '27A',
    date: '2026-06',
    place: '海边渡口',
    title: '退潮后留在礁石上的反光',
    exposure: '35mm · f/4.0 · 1/500s',
  },
  {
    frameNo: '36A',
    date: '2026-03',
    place: '桌角托盘',
    title: '待冲洗的几卷负片与旧耳机',
    exposure: '35mm · f/2.8 · 1/100s',
  },
]
