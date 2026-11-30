/**
 * 开场网络图的版面（纯数据，不碰 DOM）
 * 世界坐标以屏幕中心为原点，单位是 CSS 像素（镜头缩放为 1 时）。
 *   - 五个区块散落在网络各处，按 prev 关系连成一条折来折去的链
 *   - 几十个 P2P 节点从四面八方飞入，彼此连线，区块也接入附近的节点
 * 用固定种子的伪随机数生成，所以每次打开版面都一样。
 */

export type Point = { x: number; y: number }

/** 区块中心位置（#0..#4），刻意上下错开，不排成一行 */
export const BLOCK_POS: Point[] = [
  { x: -860, y: -190 },
  { x: -430, y: 260 },
  { x: -10, y: -300 },
  { x: 410, y: 230 },
  { x: 820, y: -110 },
]

/** 区块从哪个方向飞进来（单位向量，乘上距离就是起点偏移） */
export const BLOCK_FROM: Point[] = [
  { x: -1, y: -0.7 },
  { x: -0.5, y: 1 },
  { x: 0.2, y: -1 },
  { x: 0.7, y: 1 },
  { x: 1, y: -0.3 },
]

/** 世界的半宽、半高：网络节点分布在这个范围里，总览镜头按它来取景 */
export const WORLD = { w: 1180, h: 640 }

/** 卡片在世界里的大致半宽、半高，节点要避开这片区域 */
const CARD_HALF = { w: 200, h: 130 }

export type Peer = Point & {
  r: number
  /** 出现延迟（秒） */
  delay: number
  /** 飞入起点相对终点的偏移 */
  dx: number
  dy: number
}

export type Edge = {
  a: Point
  b: Point
  /** 开始描线的延迟（秒） */
  delay: number
  /** 是否在描完后跑一次"消息转发"的光点 */
  gossip: boolean
  /** 连向 #4 的线：挖矿阶段才画 */
  late: boolean
}

/** mulberry32：极小的种子伪随机数，返回 [0, 1) */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const dist2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2

/** 第 i 个区块落位的时刻（秒，相对网络阶段开始）；#4 不在这里出现 */
export const blockDelay = (i: number) => 0.45 + i * 0.32

/** 生成 P2P 节点和连线 */
export function buildNetwork(count = 64, seed = 20251216): { peers: Peer[]; edges: Edge[] } {
  const rand = mulberry32(seed)
  const peers: Peer[] = []

  // 撒点：落在世界范围内、避开区块卡片的位置
  let guard = 0
  while (peers.length < count && guard++ < count * 40) {
    const x = (rand() * 2 - 1) * WORLD.w
    const y = (rand() * 2 - 1) * WORLD.h
    const nearCard = BLOCK_POS.some((b) => Math.abs(b.x - x) < CARD_HALF.w && Math.abs(b.y - y) < CARD_HALF.h)
    const nearPeer = peers.some((p) => dist2(p, { x, y }) < 90 * 90)
    if (nearCard || nearPeer) continue

    // 大多数节点从"自己所在的方向"飞入，少数从随机方向斜插进来，形成交错
    const len = Math.hypot(x, y) || 1
    const angle = rand() < 0.7 ? Math.atan2(y / len, x / len) : rand() * Math.PI * 2
    const far = 900 + rand() * 700
    peers.push({
      x,
      y,
      r: rand() < 0.15 ? 4.5 : 2.5,
      delay: 0.05 + rand() * 1.3,
      dx: Math.cos(angle) * far,
      dy: Math.sin(angle) * far,
    })
  }

  // 连线：每个节点连最近的两个节点，每个区块连最近的三个节点
  const edges: Edge[] = []
  const seen = new Set<string>()
  const addEdge = (a: Point, b: Point, delay: number, late = false) => {
    const key = [a.x, a.y, b.x, b.y].join(',')
    const rev = [b.x, b.y, a.x, a.y].join(',')
    if (seen.has(key) || seen.has(rev)) return
    seen.add(key)
    edges.push({ a, b, delay, gossip: rand() < 0.3, late })
  }

  for (const p of peers) {
    const nearest = peers
      .filter((q) => q !== p)
      .sort((m, n) => dist2(p, m) - dist2(p, n))
      .slice(0, 2)
    for (const q of nearest) addEdge(p, q, Math.max(p.delay, q.delay) + 0.55)
  }

  BLOCK_POS.forEach((b, i) => {
    const nearest = [...peers].sort((m, n) => dist2(b, m) - dist2(b, n)).slice(0, 3)
    // #4 在挖矿阶段才出现，它的连线单独标记，延迟相对挖矿开始计算
    const late = i === BLOCK_POS.length - 1
    for (const q of nearest) addEdge(b, q, late ? 0.25 + rand() * 0.3 : Math.max(blockDelay(i) + 0.5, q.delay + 0.55), late)
  })

  return { peers, edges }
}
