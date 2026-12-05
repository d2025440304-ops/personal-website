/**
 * 「技术」频道项目档案数据
 * --------------------------------------------
 * 布局、互动演示仍然是代码能力；这里只保存可编辑的项目内容。
 * 图片使用 public/ 下的稳定路径，后续才能被后端/API 原样引用。
 */

export type Shot = {
  src: string
  alt: string
  width: number
  height: number
}

export type ProjectKey = string
export type ProjectDemo = 'quicktranslate' | 'claude-gui' | 'code-panel'

export type Project = {
  key: ProjectKey
  name: string
  tech: string[]
  what: string
  /** 真实的技术点，来自仓库 */
  detail?: string
  link?: string
  /** 构图：center 截图居中在上；split 文字左截图右；code 代码左文字右 */
  layout?: 'center' | 'split' | 'code'
  /** 环境光颜色，对应 index.css 里的 --hue-* */
  hue?: string
  /** 没有截图的项目用代码面板代替 */
  shot?: Shot
  /** 代码内预置的互动演示；后台新增项目只能选已有实现 */
  demo?: ProjectDemo
  /** 试玩按钮文案（动宾结构） */
  demoLabel?: string
}

export const PROJECTS: Project[] = [
  {
    key: 'quicktranslate',
    name: 'QuickTranslate',
    tech: ['Swift', 'macOS', 'Swift Testing'],
    what: '热键一按就弹出的翻译面板，不切窗口，不抢焦点。',
    detail: '四个翻译端点同时请求，谁先成功用谁；失败的端点冷却 60 秒后自动回到队列。82 个 @Test 用例覆盖（Swift Testing）。',
    link: 'https://github.com/d2025440304-ops/QuickTrans_macOS',
    layout: 'center',
    hue: 'var(--hue-qt)',
    demo: 'quicktranslate',
    demoLabel: '试玩四路竞速',
    shot: {
      src: '/images/projects/quicktranslate.webp',
      alt: 'QuickTranslate 的翻译面板：上方原句框里是 QuickTranslate，下方译文框里是"快速翻译"，背景是半透明的毛玻璃',
      width: 1024,
      height: 741,
    },
  },
  {
    key: 'claude-gui',
    name: 'Claude Code GUI',
    tech: ['TypeScript', 'Electron', 'React', 'SQLite'],
    what: '给 Claude Code 套的 macOS 桌面界面：多会话、本地存档、流式输出，右边直接看 diff。',
    detail: '助手回复按节流增量写进 SQLite，流式输出中途崩溃，已经收到的部分也不会丢。',
    link: 'https://github.com/d2025440304-ops/Claude-code-GUI',
    layout: 'split',
    hue: 'var(--hue-cc)',
    demo: 'claude-gui',
    demoLabel: '试玩断点续写',
    shot: {
      src: '/images/projects/claude-code-gui.webp',
      alt: 'Claude Code GUI 的主窗口：左侧是按项目分组的会话列表，中间是对话区，右侧面板显示代码改动的 diff',
      width: 1800,
      height: 1130,
    },
  },
  {
    key: 'datastructure',
    name: 'DataStructure_Employment',
    tech: ['C', 'CMake'],
    what: '顺序表到堆、二叉树、排序，C 手写，每个结构配一套测试。',
    detail: '三路快排一次划分出小于、等于、大于三段，等于的那段不再递归，大量重复元素时不会退化到 O(N²)。',
    link: 'https://github.com/d2025440304-ops/DataStructure_Employment',
    layout: 'code',
    hue: 'var(--hue-ds)',
    demo: 'code-panel',
  },
]
