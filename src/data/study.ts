/**
 * 「学习」频道内容数据
 * --------------------------------------------
 * 使用说明：
 *   日后想更新学习主线或读书笔记，直接修改下列数组即可：
 *   - STUDY_TRACKS：正在推进或已成体系的知识主线（含状态与关键词标签）。
 *   - STUDY_NOTES：笔记与书单卡片，点击卡片可展开查看核心要点 takeaways。
 */

export const STUDY_HERO = {
  kicker: '',
  lines: ['把名词连成网，', '再亲手推一遍。'],
  lede: '不背名词，找概念之间的因果线，直到自己能独立推演一遍。',
  primaryLabel: '看主线',
  secondaryLabel: '笔记与书单',
  bgImage: '',
  sectionTitle1: '主线',
  sectionIntro1: '长期推进的三条技术学习脉络，边读源码边写最小验证程序。',
  sectionTitle2: '笔记与书单',
  sectionIntro2: '点击任意一条展开核心结论。',
}

export type StudyTrack = {
  id: string
  num?: string
  title: string
  status?: string
  hueVar?: string
  summary: string
  topics: string[]
}

export const STUDY_TRACKS: StudyTrack[] = [
  {
    id: 'os-concurrency',
    num: '01',
    title: '操作系统与并发原语',
    status: '深入中',
    hueVar: '--hue-study',
    summary: '顺着虚拟内存、页表映射与进程调度往下挖，用小实验验证锁竞争、无锁队列与条件变量的边界条件。',
    topics: ['虚拟内存', 'epoll 事件循环', 'Mutex / Condvar', '内存屏障'],
  },
  {
    id: 'network-storage',
    num: '02',
    title: '网络协议与本地存储',
    status: '持续补充',
    hueVar: '--hue-cc',
    summary: '关注连接复用、超时退避与 WAL 日志持久化，尽量把书里的状态机落到实际抓包和崩溃恢复测试里。',
    topics: ['TCP 状态机', 'HTTP/2 多路复用', 'SQLite WAL', '指数退避'],
  },
  {
    id: 'ds-algorithms',
    num: '03',
    title: '数据结构与算法分析',
    status: '已成体系',
    hueVar: '--hue-ds',
    summary: '用 C 手写实现顺序表、堆、二叉树与常见排序，给每个结构补全测试并做复杂度分析。',
    topics: ['三路快排', '二叉堆', '二叉树', '复杂度分析'],
  },
]

export type StudyNote = {
  id: string
  kind?: string
  date?: string
  title: string
  topic?: string
  summary: string
  takeaways: string[]
}

export const STUDY_NOTES: StudyNote[] = [
  {
    id: 'note-wal',
    kind: '笔记',
    date: '2026-11',
    title: '为什么流式输出也要做节流落盘',
    topic: '本地持久化',
    summary: '逐 token 写磁盘会放大 I/O，完全等结束再写又怕中途崩溃丢上下文，节流增量写与 WAL 刚好取到折中。',
    takeaways: [
      '把高频内存追加与低频事务提交解耦，避免事件循环卡顿',
      '用单调递增序号标识 checkpoint，恢复时天然幂等',
      '写入失败时保留内存缓冲并允许退避重试，不打断主流程',
    ],
  },
  {
    id: 'book-ddia',
    kind: '书单',
    date: '2026-10',
    title: '《Designing Data-Intensive Applications》重读札记',
    topic: '数据系统',
    summary: '第二遍读更在意作者怎样把看似不同的组件都拆回“复制、分区、事务与共识”四把尺子。',
    takeaways: [
      '没有无代价的一致性，先问清楚业务容忍哪种异常现象',
      'Append-only 日志是跨系统解耦与重放状态最稳的抽象',
      '把“部分失败”当常态设计，而不是事后补丁',
    ],
  },
  {
    id: 'note-midstate',
    kind: '笔记',
    date: '2026-09',
    title: 'SHA-256 前缀不变时的 Midstate 预计算',
    topic: '密码学与性能',
    summary: '挖矿只需要改末尾 nonce，把前面完整的 64 字节块提前压进 8 个状态字，避免对不变前缀重复压缩。',
    takeaways: [
      '把分配在热循环里的 Uint8Array 移到预分配缓冲，彻底消除 GC 抖动',
      '利用 Web Worker 把密集循环移出主线程，画面只定时拿快照',
      '做优化前先写 0–200 字节长度与前缀进位边界测试（对照 Node crypto），确保零比特偏差',
    ],
  },
  {
    id: 'book-csapp',
    kind: '书单',
    date: '2026-07',
    title: '《深入理解计算机系统》第 6 章局部性实验',
    topic: '体系结构',
    summary: '同样是 O(N²) 的二维数组遍历，换一下内外层循环顺序，L1 Cache 命中率就能差出一个数量级。',
    takeaways: [
      '步长为 1 的连续访问能吃满硬件预取器',
      '算法复杂度里的常数项在真实硬件上往往决定体感速度',
    ],
  },
  {
    id: 'note-swift-concurrency',
    kind: '笔记',
    date: '2026-06',
    title: 'Swift 结构化并发里的先返回者胜出',
    topic: '并发模型',
    summary: '用 TaskGroup 并发请求多个翻译接口时，拿到第一个有效结果立即 cancelAll，避免长尾请求拖慢面板。',
    takeaways: [
      '竞速场景必须显式处理所有子任务均失败的聚合错误',
      '对失败节点记录 60s 冷却时间，减少无意义重试开销',
    ],
  },
]
