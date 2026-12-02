import { describe, expect, it } from 'vitest'
import { MINER_COUNT, blockDelay, buildWorld, type Point, type World } from './components/network'

/**
 * 网络版面的测试盯住"布局算法必须守住的不变量"，
 * 不盯具体坐标（坐标每次进站都该不同）：
 *   - 四张历史卡片 + MINER_COUNT 个矿工，卡片矩形永不重叠
 *   - prev 链的折线不自交；矿工到链尾的一段也不和已有链段相交
 *   - P2P 节点彼此至少间隔 90px、不压卡片、都在取景框内
 *   - 连线没有重复，端点都是真实存在的节点
 * 这些不变量一旦破了，开场动画就会穿帮（线穿过卡片、点叠点）。
 */

// 与 network.ts 里的设计常量对应（卡片半宽半高、间距阈值）
const CARD_HALF = { w: 150, h: 105 }
const PEER_MIN_DIST = 90
const PEER_CARD_MARGIN = { x: CARD_HALF.w + 40, y: CARD_HALF.h + 30 }
const SPREAD_EXTRA = { w: 140, h: 110 }
// 卡片矩形 (300 × 210) 不重叠的充要条件：某一轴的间隔不小于卡片全宽/全高
const NO_OVERLAP_X = CARD_HALF.w * 2
const NO_OVERLAP_Y = CARD_HALF.h * 2

// 矿工到链尾的距离区间（LayoutProfile 里 minerMin/minerMax）
const MINER_RANGE = { landscape: [380, 1150], portrait: [320, 980] } as const

const side = (a: Point, b: Point, c: Point) =>
  Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))
/** 线段 p1p2 与 p3p4 真相交（仅碰端点不算）——与实现同款算法 */
const crosses = (p1: Point, p2: Point, p3: Point, p4: Point) =>
  side(p1, p2, p3) * side(p1, p2, p4) < 0 && side(p3, p4, p1) * side(p3, p4, p2) < 0

const dist2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2

const cardsOf = (w: World) => [...w.blocks, ...w.miners]

/** 所有卡片矩形互不重叠 */
function expectNoCardOverlap(w: World) {
  const cards = cardsOf(w)
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const dx = Math.abs(cards[i].x - cards[j].x)
      const dy = Math.abs(cards[i].y - cards[j].y)
      expect(dx >= NO_OVERLAP_X || dy >= NO_OVERLAP_Y).toBe(true)
    }
  }
}

/** prev 链折线不自交；每个矿工接链尾的一段也不穿过已有链段 */
function expectChainNotSelfCrossing(w: World) {
  const { blocks, miners } = w
  for (let i = 1; i < blocks.length; i++) {
    // 新段 (blocks[i-1] → blocks[i]) 只允许共享端点地紧挨上一段
    for (let j = 0; j < i - 1; j++) {
      expect(crosses(blocks[j], blocks[j + 1], blocks[i - 1], blocks[i])).toBe(false)
    }
  }
  const tail = blocks[blocks.length - 1]
  for (const m of miners) {
    for (let j = 0; j < blocks.length - 2; j++) {
      expect(crosses(blocks[j], blocks[j + 1], tail, m)).toBe(false)
    }
  }
}

/** 基础结构：数量、id、取景框 */
function expectShape(w: World, portrait: boolean) {
  const [min, max] = MINER_RANGE[portrait ? 'portrait' : 'landscape']
  expect(w.blocks).toHaveLength(4)
  expect(w.miners).toHaveLength(MINER_COUNT)

  const ids = w.miners.map((m) => m.id)
  expect(new Set(ids).size).toBe(MINER_COUNT) // 矿工 id 互不相同
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{4}$/)

  // 卡片都装在对外宣称的取景框内（half 含卡片半宽；shift 时有 ±1 的取整）
  for (const p of cardsOf(w)) {
    expect(Math.abs(p.x)).toBeLessThanOrEqual(w.half.w - CARD_HALF.w + 1)
    expect(Math.abs(p.y)).toBeLessThanOrEqual(w.half.h - CARD_HALF.h + 1)
  }

  // 矿工离链尾不远不近：胜出后接上去的那段长度可控
  const tail = w.blocks[3]
  for (const m of w.miners) {
    const d = Math.sqrt(dist2(m, tail))
    expect(d).toBeGreaterThanOrEqual(min)
    expect(d).toBeLessThanOrEqual(max)
  }
}

/** 节点撒点：数量、间距、避让、取景框 */
function expectPeers(w: World, expectedCount: number) {
  expect(w.peers).toHaveLength(expectedCount)
  for (const p of w.peers) {
    // 在取景框内
    expect(Math.abs(p.x)).toBeLessThanOrEqual(w.half.w + SPREAD_EXTRA.w)
    expect(Math.abs(p.y)).toBeLessThanOrEqual(w.half.h + SPREAD_EXTRA.h)
    // 不压任何卡片
    for (const c of cardsOf(w)) {
      const dx = Math.abs(p.x - c.x)
      const dy = Math.abs(p.y - c.y)
      expect(dx >= PEER_CARD_MARGIN.x || dy >= PEER_CARD_MARGIN.y).toBe(true)
    }
    // 飞入起点有定义
    expect(p.delay).toBeGreaterThan(0)
  }
  // 彼此至少隔 90px
  for (let i = 0; i < w.peers.length; i++) {
    for (let j = i + 1; j < w.peers.length; j++) {
      expect(dist2(w.peers[i], w.peers[j])).toBeGreaterThanOrEqual(PEER_MIN_DIST ** 2)
    }
  }
}

/** 连线：端点真实、无重复、矿工连线成对 */
function expectEdges(w: World) {
  const nodes = [...w.peers, ...cardsOf(w)]
  const keys = new Set<string>()

  for (const e of w.edges) {
    // 端点必须是真实存在的节点（引用相等，防止坐标漂移出幽灵线）
    expect(nodes).toContain(e.a)
    expect(nodes).toContain(e.b)
    expect(e.a).not.toBe(e.b)

    // 无重复（不分方向）
    const k = [e.a.x, e.a.y, e.b.x, e.b.y].join(',')
    const rev = [e.b.x, e.b.y, e.a.x, e.a.y].join(',')
    expect(keys.has(k) || keys.has(rev)).toBe(false)
    keys.add(k)

    expect(Number.isFinite(e.delay) && e.delay >= 0).toBe(true)
    expect(typeof e.gossip).toBe('boolean')
    expect(e.miner === null || (e.miner >= 0 && e.miner < MINER_COUNT)).toBe(true)
  }

  // 每个矿工恰好 2 条连线（接最近两个节点）
  for (let k = 0; k < MINER_COUNT; k++) {
    expect(w.edges.filter((e) => e.miner === k)).toHaveLength(2)
  }

  // 每个节点至少有 1 条连线：孤岛节点在画面上会悬空
  for (const n of nodes) {
    const degree = w.edges.filter((e) => e.a === n || e.b === n).length
    expect(degree).toBeGreaterThanOrEqual(1)
  }
}

describe('buildWorld：横屏版面', () => {
  const world = buildWorld(false, 42)

  it('结构合法', () => expectShape(world, false))
  it('卡片不重叠', () => expectNoCardOverlap(world))
  it('链不自交', () => expectChainNotSelfCrossing(world))
  it('节点撒点符合规则（64 个）', () => expectPeers(world, 64))
  it('连线符合规则', () => expectEdges(world))

  it('历史区块的飞入方向都是单位向量', () => {
    for (const f of world.from) {
      const len = Math.sqrt(f.x * f.x + f.y * f.y)
      expect(len).toBeCloseTo(1, 6)
    }
  })
})

describe('buildWorld：竖屏版面', () => {
  const world = buildWorld(true, 42)

  it('结构合法', () => expectShape(world, true))
  it('卡片不重叠', () => expectNoCardOverlap(world))
  it('链不自交', () => expectChainNotSelfCrossing(world))
  it('节点撒点符合规则（44 个）', () => expectPeers(world, 44))
  it('连线符合规则', () => expectEdges(world))
})

describe('buildWorld：确定性与随机性', () => {
  it('同一种子产生完全相同的版面', () => {
    expect(buildWorld(false, 1234)).toEqual(buildWorld(false, 1234))
    expect(buildWorld(true, 1234)).toEqual(buildWorld(true, 1234))
  })

  it('不同种子产生不同版面', () => {
    expect(buildWorld(false, 1)).not.toEqual(buildWorld(false, 2))
  })
})

describe('blockDelay：历史区块的落位节奏', () => {
  it('第 i 块在 0.45 + i × 0.32 秒落位', () => {
    expect(blockDelay(0)).toBeCloseTo(0.45)
    expect(blockDelay(1)).toBeCloseTo(0.77)
    expect(blockDelay(2)).toBeCloseTo(1.09)
    expect(blockDelay(3)).toBeCloseTo(1.41)
  })
})

describe('buildWorld：鲁棒性扫描', () => {
  it('任意种子（含触发保底版面的种子）都不抛异常，形状始终合法', () => {
    for (let seed = 0; seed < 60; seed++) {
      for (const portrait of [false, true]) {
        const w = buildWorld(portrait, seed)
        expect(w.blocks).toHaveLength(4)
        expect(w.miners).toHaveLength(MINER_COUNT)
        expectNoCardOverlap(w)
        expectChainNotSelfCrossing(w)
      }
    }
  })
})
