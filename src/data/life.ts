import rooftopSky from '../assets/rooftop-sky.webp'
import voidDoves from '../assets/void-doves.webp'
import liveFrame from '../assets/live-frame.webp'

/**
 * 「生活」频道内容数据
 * --------------------------------------------
 * 使用说明：
 *   日后想新增或修改生活记录，只需要直接编辑本文件里的数组即可：
 *   - LIFE_MOMENTS：每条代表一张切片；填入 image 后卡片与放大层会显示真实照片。
 *   - LIFE_RHYTHM：三组日常偏好标签（最近常听 / 常去的地方 / 手边工具）。
 *   - LIFE_GATE_FRAMES：进入「生活」频道前播放的 4 帧开场。
 */

export const LIFE_HERO = {
  lines: ['楼顶风很大，', '街角的光很慢。'],
  lede: '这里不聊性能和架构，只放日常拍下的画面、常听的专辑和手边器物。',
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
  /** 切片主色调（RGB 三元组），用于未放图时的暗色构图 */
  accentTint: string
  /** 真实照片地址；填入后自动替换为照片展示 */
  image?: string
}

export const LIFE_MOMENTS: LifeMoment[] = [
  {
    id: 'rooftop-corner',
    frameNo: '09A',
    date: '2026-10',
    location: '老楼转角',
    category: '城市',
    title: '白瓷砖转角把天切开',
    excerpt: '旧楼的瓷砖、钢蓝的天和路牌边缘挤在同一个画面里。抬头往上看，城市忽然只剩线条和风。',
    exif: '35mm · f/4.0 · 1/500s',
    accentTint: '125 162 191',
    image: rooftopSky,
  },
  {
    id: 'void-doves',
    frameNo: '14A',
    date: '2026-09',
    location: '黑场边上',
    category: '光影',
    title: '黑场里只剩两翼白',
    excerpt: '没有背景可以解释，也没有多余颜色。视线只能跟着翅膀的边缘走，直到两只鸟拉开距离。',
    exif: '50mm · f/2.0 · 1/1000s',
    accentTint: '224 220 212',
    image: voidDoves,
  },
  {
    id: 'live-crowd',
    frameNo: '21A',
    date: '2026-08',
    location: 'livehouse 前排',
    category: '日常',
    title: '闪光灯扫过人群那一秒',
    excerpt: '快门按下去那一秒，手臂、帽檐、白色卫衣和一片粗糙的黑同时定住，像散场后真正留下的记忆。',
    exif: '28mm · f/2.8 · 1/60s',
    accentTint: '201 155 102',
    image: liveFrame,
  },
  {
    id: 'late-convenience',
    frameNo: '24A',
    date: '2026-07',
    location: '街角便利店',
    category: '城市',
    title: '零点后的便利店灯箱',
    excerpt: '写完一个模块下楼买热美式。街上只剩玻璃灯箱亮着，湿气把路面压成一条暗色镜面。',
    exif: '50mm · f/1.8 · 1/60s',
    accentTint: '125 162 191',
  },
  {
    id: 'rainy-desk',
    frameNo: '27A',
    date: '2026-06',
    location: '书桌窗台',
    category: '日常',
    title: '雨天台灯和半杯手冲',
    excerpt: '雨点敲窗的时候不适合开新坑。把书摊在台灯下，咖啡凉了一半，页面反而看得很慢。',
    exif: '28mm · f/2.8 · 1/80s',
    accentTint: '201 155 102',
  },
  {
    id: 'harbor-ferry',
    frameNo: '32A',
    date: '2026-05',
    location: '江边渡口',
    category: '光影',
    title: '退潮后的礁石反光',
    excerpt: '风把水面吹碎，反光亮一阵暗一阵。远处轮渡鸣笛很长，站在岸边的人都没有说话。',
    exif: '35mm · f/4.0 · 1/500s',
    accentTint: '138 176 168',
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
    tags: ['Melodic Rap', '中文说唱', 'Jazz Hip-Hop', 'Post-Rock'],
  },
  {
    label: '常去的地方',
    hueVar: '--hue-cc',
    tags: ['江边步道', '老街巷口', '夜间便利店', '学校天台'],
  },
  {
    label: '手边工具',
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
    date: '2026.10',
    place: '老楼转角',
    title: '白瓷砖转角把天切开',
    exposure: '35mm · f/4.0 · 1/500s',
  },
  {
    frameNo: '14A',
    date: '2026.09',
    place: '黑场边上',
    title: '黑场里只剩两翼白',
    exposure: '50mm · f/2.0 · 1/1000s',
  },
  {
    frameNo: '21A',
    date: '2026.08',
    place: 'livehouse 前排',
    title: '闪光灯扫过人群那一秒',
    exposure: '28mm · f/2.8 · 1/60s',
  },
  {
    frameNo: '24A',
    date: '2026.07',
    place: '街角便利店',
    title: '零点后的便利店灯箱',
    exposure: '50mm · f/1.8 · 1/60s',
  },
]
