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
  /** 演示视频路径（public/ 下的相对路径） */
  video?: string
}

export const PROJECTS: Project[] = [
  {
    key: 'quicktranslate',
    name: 'QuickTranslate',
    tech: ['Swift', 'macOS', 'Swift Testing'],
    what: '⌃⌘M 一键唤起的 Liquid Glass 翻译面板，不切窗口、不抢焦点、全程键盘流。',
    detail: '本地识别中英方向与口语缩写（u→you），多源并发竞速、失败端点冷却 60 秒自动恢复，Keychain 存 Key。67 个 @Test 用例覆盖（Swift Testing）。',
    link: 'https://github.com/d2025440304-ops/QuickTrans_macOS',
    layout: 'center',
    hue: 'var(--hue-qt)',
    demo: 'quicktranslate',
    demoLabel: '试玩四路竞速',
    video: '/videos/quicktranslate-demo.mp4',
    shot: {
      src: '/images/projects/quicktranslate.webp',
      alt: 'QuickTranslate 升级后的 macOS Liquid Glass 翻译面板：左上角是自动检测·中英互译切换，中间是原文与译文两块半透明毛玻璃输入输出区，底部标注 ↩翻译、⌘C复制 与 Esc 关闭快捷键',
      width: 1018,
      height: 765,
    },
  },
  {
    key: 'claude-gui',
    name: 'Claude Code GUI',
    tech: ['TypeScript', 'Electron', 'React', 'SQLite', 'Agent SDK'],
    what: '给 Claude Code 做的 macOS 桌面端：Agent / Chat 双模式、按项目分组的多会话工作台，支持权限档位与外部会话接续。',
    detail: '集成 Agent SDK 与本地 WAL SQLite：流式输出 400ms 节流增量落库不丢进度，配合虚拟滚动、4 套强调色主题与文件/图片附件。',
    link: 'https://github.com/d2025440304-ops/Claude-code-GUI',
    layout: 'split',
    hue: 'var(--hue-cc)',
    demo: 'claude-gui',
    demoLabel: '试玩断点续写',
    shot: {
      src: '/images/projects/claude-code-gui.webp',
      alt: '升级后的 Claude Code Desktop 浅色主窗口：左侧是新建对话与按项目目录分组的会话树，上方提供 Agent/Chat 模式与工作目录切换，中间是快捷指令入口，底部包含文件附件及 Ask/Auto/Plan/Skip 权限控制栏',
      width: 1023,
      height: 715,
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
