/**
 * 开场网络图的版面（纯数据，不碰 DOM）
 * 世界坐标以屏幕中心为原点，单位是 CSS 像素（镜头缩放为 1 时）。
 *   - 四个历史区块随机游走着散开，按 prev 关系连成一条不自交的折线
 *   - 几个矿工散在别处，各自托着一张候选区块 #4，挖矿时同时竞争
 *   - 几十个 P2P 节点从四面八方飞入，彼此连线，区块和矿工也接入附近的节点
 * 每次进站换一个随机种子，所以每次的版面都不一样。
 */

export type Point = { x: number; y: number }

export type Miner = Point & {
  /** 矿工节点的短 id（4 位十六进制），会写进候选区块头参与哈希 */
  id: string
}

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
  /** 连向第几个矿工的线：挖矿阶段才画；普通连线为 null */
  miner: number | null
}

export type World = {
  /** 历史区块 #0..#3 的中心 */
  blocks: Point[]
  /** 历史区块从哪个方向飞进来（单位向量） */
  from: Point[]
  /** 参与竞争的矿工，候选区块就放在矿工的位置上 */
  miners: Miner[]
  /** 全部卡片外框的半宽、半高，总览镜头按它取景 */
  half: { w: number; h: number }
  peers: Peer[]
  edges: Edge[]
}

/** 同时挖矿的节点数 */
export const MINER_COUNT = 4

/** 卡片在世界里的大致半宽、半高 */
const CARD_HALF = { w: 150, h: 105 }
/** 两张卡片中心至少隔开这么远（横向或纵向满足其一即可），卡片之间留出空隙 */
const GAP = { w: CARD_HALF.w * 2 + 70, h: CARD_HALF.h * 2 + 60 }
/** 卡片中心可以落的范围（重新居中之前） */
const BOUND = { w: 980, h: 500 }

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

/** 两张卡片是否挤在一起 */
const overlaps = (a: Point, b: Point) => Math.abs(a.x - b.x) < GAP.w && Math.abs(a.y - b.y) < GAP.h

/** 线段 p1p2 与 p3p4 是否真正相交（只碰到端点不算） */
function crosses(p1: Point, p2: Point, p3: Point, p4: Point): boolean {
  const side = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))
  return side(p1, p2, p3) * side(p1, p2, p4) < 0 && side(p3, p4, p1) * side(p3, p4, p2) < 0
}

/** 第 i 个历史区块落位的时刻（秒，相对网络阶段开始） */
export const blockDelay = (i: number) => 0.45 + i * 0.32

/** 摆一次卡片：历史区块随机游走，矿工随机撒在空处；摆不下返回 null，由调用方重来 */
function placeCards(rand: () => number): { blocks: Point[]; miners: Point[] } | null {
  const inBounds = (p: Point) => Math.abs(p.x) <= BOUND.w && Math.abs(p.y) <= BOUND.h
  const anywhere = () => ({ x: (rand() * 2 - 1) * BOUND.w, y: (rand() * 2 - 1) * BOUND.h })

  const blocks: Point[] = [anywhere()]
  for (let i = 1; i < 4; i++) {
    const prev = blocks[i - 1]
    let placed = false
    for (let t = 0; t < 120 && !placed; t++) {
      const angle = rand() * Math.PI * 2
      const d = 400 + rand() * 280
      const p = { x: prev.x + Math.cos(angle) * d, y: prev.y + Math.sin(angle) * d }
      if (!inBounds(p) || blocks.some((b) => overlaps(b, p))) continue
      // 新的一段不能和更早的段相交（紧挨着的上一段共享端点，不用查）
      if (blocks.slice(0, -2).some((b, j) => crosses(b, blocks[j + 1], prev, p))) continue
      blocks.push(p)
      placed = true
    }
    if (!placed) return null
  }

  // 矿工：离链尾不远不近，胜出后接上去的那一段也不和已有的链相交
  const tail = blocks[3]
  const miners: Point[] = []
  for (let t = 0; t < 600 && miners.length < MINER_COUNT; t++) {
    const p = anywhere()
    if ([...blocks, ...miners].some((b) => overlaps(b, p))) continue
    const d = Math.sqrt(dist2(p, tail))
    if (d < 380 || d > 1150) continue
    if (blocks.slice(0, -2).some((b, j) => crosses(b, blocks[j + 1], tail, p))) continue
    miners.push(p)
  }
  return miners.length === MINER_COUNT ? { blocks, miners } : null
}

/** 万一随机摆了很多次都摆不下，用这套手摆的散布兜底 */
const FALLBACK = {
  blocks: [
    { x: -720, y: 260 },
    { x: -380, y: -230 },
    { x: 60, y: 120 },
    { x: 330, y: -300 },
  ],
  miners: [
    { x: 780, y: -40 },
    { x: 480, y: 330 },
    { x: -820, y: -300 },
    { x: -60, y: -470 },
  ],
}

/** 生成一张新的网络：卡片位置、矿工、P2P 节点和连线 */
export function buildWorld(seed = (Math.random() * 2 ** 32) >>> 0, peerCount = 64): World {
  const rand = mulberry32(seed)

  let cards = placeCards(rand)
  for (let tries = 0; !cards && tries < 60; tries++) cards = placeCards(rand)
  cards ??= FALLBACK

  // 把整组卡片挪到原点中心，算出外框
  const all = [...cards.blocks, ...cards.miners]
  const xs = all.map((p) => p.x)
  const ys = all.map((p) => p.y)
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2
  const shift = (p: Point) => ({ x: Math.round(p.x - cx), y: Math.round(p.y - cy) })
  const blocks = cards.blocks.map(shift)
  const half = {
    w: (Math.max(...xs) - Math.min(...xs)) / 2 + CARD_HALF.w,
    h: (Math.max(...ys) - Math.min(...ys)) / 2 + CARD_HALF.h,
  }

  // 矿工 id 互不相同
  const ids = new Set<string>()
  const miners: Miner[] = cards.miners.map((p) => {
    let id = ''
    do id = Math.floor(rand() * 0x10000).toString(16).padStart(4, '0')
    while (ids.has(id))
    ids.add(id)
    return { ...shift(p), id }
  })

  // 历史区块大致从自己所在的方向飞进来，略带一点偏斜
  const from = blocks.map((p) => {
    const angle = Math.atan2(p.y, p.x) + (rand() - 0.5) * 0.8
    return { x: Math.cos(angle), y: Math.sin(angle) }
  })

  // 撒点：比卡片外框再大一圈，避开所有卡片和彼此
  const spread = { w: half.w + 140, h: half.h + 110 }
  const cardsNow: Point[] = [...blocks, ...miners]
  const peers: Peer[] = []
  let guard = 0
  while (peers.length < peerCount && guard++ < peerCount * 40) {
    const x = (rand() * 2 - 1) * spread.w
    const y = (rand() * 2 - 1) * spread.h
    const nearCard = cardsNow.some((b) => Math.abs(b.x - x) < CARD_HALF.w + 40 && Math.abs(b.y - y) < CARD_HALF.h + 30)
    const nearPeer = peers.some((p) => dist2(p, { x, y }) < 90 * 90)
    if (nearCard || nearPeer) continue

    // 大多数节点从"自己所在的方向"飞入，少数从随机方向斜插进来，形成交错
    const angle = rand() < 0.7 ? Math.atan2(y, x) : rand() * Math.PI * 2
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

  // 连线：每个节点连最近的两个节点，每个历史区块连最近的三个节点，每个矿工连最近的两个节点
  const edges: Edge[] = []
  const seen = new Set<string>()
  const addEdge = (a: Point, b: Point, delay: number, miner: number | null = null) => {
    const key = [a.x, a.y, b.x, b.y].join(',')
    const rev = [b.x, b.y, a.x, a.y].join(',')
    if (seen.has(key) || seen.has(rev)) return
    seen.add(key)
    edges.push({ a, b, delay, gossip: rand() < 0.3, miner })
  }
  const nearestPeers = (p: Point, n: number) =>
    peers
      .filter((q) => q !== p)
      .sort((m, k) => dist2(p, m) - dist2(p, k))
      .slice(0, n)

  for (const p of peers) {
    for (const q of nearestPeers(p, 2)) addEdge(p, q, Math.max(p.delay, q.delay) + 0.55)
  }
  blocks.forEach((b, i) => {
    for (const q of nearestPeers(b, 3)) addEdge(b, q, Math.max(blockDelay(i) + 0.5, q.delay + 0.55))
  })
  // 矿工的连线延迟相对挖矿开始计算
  miners.forEach((m, k) => {
    for (const q of nearestPeers(m, 2)) addEdge(m, q, 0.2 + k * 0.12 + rand() * 0.25, k)
  })

  return { blocks, from, miners, half, peers, edges }
}
