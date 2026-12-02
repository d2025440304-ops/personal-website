/**
 * 「学习」频道内容数据
 * --------------------------------------------
 * 使用说明：
 *   日后想更新学习主线、读书笔记或知识图谱节点，直接修改下列数组即可：
 *   - STUDY_TRACKS：正在推进或已成体系的知识主线（含进度百分比与关键词胶囊）。
 *   - STUDY_NOTES：笔记与书单卡片，点击卡片可展开查看核心要点 takeaways。
 *   - STUDY_GATE_GRAPH：开场「知识脉络点亮」动画里的 4 个核心簇及子概念。
 */

export const STUDY_HERO = {
  lines: ['从系统调用、网络协议，', '到亲手写通每一行实现，', '把零散概念接成网络。'],
  lede: '学习不是把名词背下来，而是找到概念之间的因果连线，直到能独立推演一遍。',
  primaryLabel: '看主线',
  secondaryLabel: '笔记与书单',
}

export type StudyTrack = {
  id: string
  num: string
  title: string
  status: '深入中' | '已成体系' | '持续补充'
  progress: number
  hueVar: string
  summary: string
  topics: string[]
}

export const STUDY_TRACKS: StudyTrack[] = [
  {
    id: 'os-concurrency',
    num: '01',
    title: '操作系统与并发原语',
    status: '深入中',
    progress: 72,
    hueVar: '--hue-study',
    summary: '顺着虚拟内存、页表映射与进程调度往下挖，用小实验验证锁竞争、无锁队列与条件变量的边界条件。',
    topics: ['虚拟内存', 'epoll 事件循环', 'Mutex / Condvar', '内存屏障'],
  },
  {
    id: 'network-storage',
    num: '02',
    title: '网络协议与本地存储',
    status: '持续补充',
    progress: 64,
    hueVar: '--hue-cc',
    summary: '关注连接复用、超时退避与 WAL 日志持久化，尽量把书里的状态机落到实际抓包和崩溃恢复测试里。',
    topics: ['TCP 状态机', 'HTTP/2 多路复用', 'SQLite WAL', '指数退避'],
  },
  {
    id: 'ds-algorithms',
    num: '03',
    title: '数据结构与算法分析',
    status: '已成体系',
    progress: 88,
    hueVar: '--hue-ds',
    summary: '用 C99 从零实现线性表、堆、平衡树与各类排序，给每个结构补全边界单测并对照时间复杂度曲线。',
    topics: ['三路快排', '二叉堆', '红黑树旋转', '复杂度推导'],
  },
]

export type StudyNote = {
  id: string
  kind: '笔记' | '书单'
  date: string
  title: string
  topic: string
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
    summary: '第二遍读更在意作者怎样把看似不同的组件都拆回「复制、分区、事务与共识」四把尺子。',
    takeaways: [
      '没有无代价的一致性，先问清楚业务容忍哪种异常现象',
      'Append-only 日志是跨系统解耦与重放状态最稳的抽象',
      '把「部分失败」当常态设计，而不是事后补丁',
    ],
  },
  {
    id: 'note-midstate',
    kind: '笔记',
    date: '2026-09',
    title: 'SHA-256 前缀不变时的 Midstate 预计算',
    topic: '密码学与性能',
    summary: '挖矿只需要改末尾 nonce，把前面完整的 64 字节块提前压进 8 个状态字，单核吞吐直接翻数倍。',
    takeaways: [
      '把分配在热循环里的 Uint8Array 移到预分配缓冲，彻底消除 GC 抖动',
      '利用 Web Worker 把密集循环移出主线程，画面只定时拿快照',
      '做优化前先把 0–200 全长度边界和多组前缀×nonce 对照 Node crypto，确保零比特偏差',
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

export type StudyGateCluster = {
  id: string
  label: string
  sub: string
  nodes: string[]
}

export const STUDY_GATE_GRAPH: StudyGateCluster[] = [
  {
    id: 'os',
    label: '操作系统',
    sub: '调度 · 虚存 · 同步原语',
    nodes: ['页表映射', 'epoll', 'Mutex', '无锁队列', '上下文切换'],
  },
  {
    id: 'net',
    label: '网络协议',
    sub: '传输 · 多路复用 · 容错',
    nodes: ['TCP 状态机', 'TLS 握手', 'HTTP/2', '连接池', '退避冷却'],
  },
  {
    id: 'algo',
    label: '数据结构',
    sub: '分治 · 树 · 复杂度分析',
    nodes: ['三路快排', '二叉堆', '红黑树', '哈希散列', '单测驱动'],
  },
  {
    id: 'sys',
    label: '工程系统',
    sub: '持久化 · 并发 · 观测性',
    nodes: ['SQLite WAL', 'Midstate', 'Web Worker', '流式状态', '性能剖析'],
  },
]
