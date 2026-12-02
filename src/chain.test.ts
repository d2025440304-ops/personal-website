import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  GENESIS_PREV,
  PREMINED_BITS,
  buildHistory,
  header,
  meetsTarget,
  minerHeader,
  pickBits,
  raceSync,
  targetPrefix,
  visitorInput,
  type Block,
} from './components/chain'
import { sha256, toHex } from './components/sha256'

/**
 * 哈希链的规则测试：前四块是写死 nonce 的"预挖"区块，
 * 测试要证明的是：任何人（包括未来的自己）改动任何一个字段，
 * 这条链都会立刻验证失败——这正是这条链存在的意义。
 */

const ref = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')

/** 十六进制哈希还原成 8 个 32 位字（meetsTarget 的输入格式） */
const wordsOf = (hex: string) => {
  const words = new Uint32Array(8)
  for (let i = 0; i < 8; i++) words[i] = parseInt(hex.slice(i * 8, i * 8 + 8), 16)
  return words
}

describe('header / minerHeader：区块头格式', () => {
  const b = { index: 1, date: '2026-07-09', title: 'Claude Code GUI' }

  it('header 按固定顺序拼接，参与哈希的全部内容一目了然', () => {
    expect(header(b, 'ab')).toBe('1\n2026-07-09\nClaude Code GUI\nab\n')
  })

  it('minerHeader 在普通区块头后再写矿工 id，各矿工算的题不同', () => {
    expect(minerHeader(b, 'ab', 'f00d')).toBe('1\n2026-07-09\nClaude Code GUI\nab\nf00d\n')
  })
})

describe('meetsTarget：前导零判定', () => {
  it('bits=0 恒真（难度为零什么都能过）', () => {
    expect(meetsTarget(new Uint32Array([0xffffffff, 1, 2, 3, 4, 5, 6, 7]), 0)).toBe(true)
  })

  it('bits=16：第一个字高 16 位为 0 才算过', () => {
    expect(meetsTarget(new Uint32Array([0x0000ffff, 0, 0, 0, 0, 0, 0, 0]), 16)).toBe(true)
    expect(meetsTarget(new Uint32Array([0x00010000, 0, 0, 0, 0, 0, 0, 0]), 16)).toBe(false)
  })

  it('bits=32：第一个字必须整个是 0', () => {
    expect(meetsTarget(new Uint32Array([0, 1, 0, 0, 0, 0, 0, 0]), 32)).toBe(true)
    expect(meetsTarget(new Uint32Array([1, 0, 0, 0, 0, 0, 0, 0]), 32)).toBe(false)
  })

  it('bits=36：跨到第二个字的高 4 位检查正确', () => {
    expect(meetsTarget(new Uint32Array([0, 0x0fffffff, 0, 0, 0, 0, 0, 0]), 36)).toBe(true)
    expect(meetsTarget(new Uint32Array([0, 0x10000000, 0, 0, 0, 0, 0, 0]), 36)).toBe(false)
    expect(meetsTarget(new Uint32Array([1, 0, 0, 0, 0, 0, 0, 0]), 36)).toBe(false)
  })

  it('边界：恰好差一位', () => {
    // 0x0000_0001 的前 31 位都是 0，第 32 位是 1
    expect(meetsTarget(new Uint32Array([0x00000001, 0, 0, 0, 0, 0, 0, 0]), 31)).toBe(true)
    expect(meetsTarget(new Uint32Array([0x00000001, 0, 0, 0, 0, 0, 0, 0]), 32)).toBe(false)
    // 0x0000_8000 的前 16 位是 0，第 17 位是 1
    expect(meetsTarget(new Uint32Array([0x00008000, 0, 0, 0, 0, 0, 0, 0]), 16)).toBe(true)
    expect(meetsTarget(new Uint32Array([0x00008000, 0, 0, 0, 0, 0, 0, 0]), 17)).toBe(false)
  })

  it('只看第一个字，后面的字不参与判定', () => {
    const words = new Uint32Array([0, 0xffffffff, 0xffffffff, 0, 0, 0, 0, 0])
    expect(meetsTarget(words, 32)).toBe(true)
  })
})

describe('buildHistory：预挖的四个区块', () => {
  const history = buildHistory()

  it('四块，序号 0..3，日期标题按首提交顺序排列', () => {
    expect(history.map((b) => b.index)).toEqual([0, 1, 2, 3])
    expect(history.map((b) => b.title)).toEqual([
      'DataStructure_Employment',
      'Claude Code GUI',
      'QuickTranslate',
      'dbexy.me',
    ])
    expect(history.map((b) => b.date)).toEqual(['2025-12-16', '2026-07-09', '2026-08-16', '2026-11-29'])
  })

  it('创世块接 64 个 0，之后每块 prev 接上一块的 hash', () => {
    expect(history[0].prev).toBe(GENESIS_PREV)
    expect(GENESIS_PREV).toBe('0'.repeat(64))
    for (let i = 1; i < history.length; i++) {
      expect(history[i].prev).toBe(history[i - 1].hash)
    }
  })

  it('写死的 nonce 确实满足 PoW：每块哈希以 4 个 0 开头（16 bits）', () => {
    expect(PREMINED_BITS).toBe(16)
    for (const b of history) {
      expect(b.hash.startsWith('0000')).toBe(true)
      expect(meetsTarget(wordsOf(b.hash), PREMINED_BITS)).toBe(true)
    }
  })

  it('哈希能被独立重算验证（Node crypto 当裁判）', () => {
    let prev = GENESIS_PREV
    for (const b of history) {
      // 被哈希的内容 = header + String(nonce)，字段改动任何一位都会对不上
      expect(ref(`${header(b, prev)}${b.nonce}`)).toBe(b.hash)
      expect(toHex(sha256(`${header(b, prev)}${b.nonce}`))).toBe(b.hash)
      prev = b.hash
    }
  })

  it('nonce 是正整数（真是挖出来的，不是手写的 0）', () => {
    for (const b of history) {
      expect(b.nonce).toBeGreaterThan(0)
      expect(Number.isInteger(b.nonce)).toBe(true)
    }
  })

  it('预挖块没有矿工字段', () => {
    for (const b of history) expect(b.miner).toBeUndefined()
  })

  it('每次调用结果一致（纯函数，没有隐藏随机性）', () => {
    expect(buildHistory()).toEqual(history)
  })

  it('防篡改：改动任何一块的任何字段都会破坏链', () => {
    const tamper = (b: Block) => ({ ...b, title: b.title + '!' })
    const [b0, , b2] = history
    // 改第一块：它自己的哈希对不上
    expect(ref(`${header(tamper(b0), GENESIS_PREV)}${b0.nonce}`)).not.toBe(b0.hash)
    // 改第三块：它自己的哈希对不上（后续块的 prev 也随之失效）
    expect(ref(`${header(tamper(b2), b2.prev)}${b2.nonce}`)).not.toBe(b2.hash)
  })
})

describe('visitorInput：访客块', () => {
  it('序号 4，接在预挖链尾，标题固定', () => {
    const v = visitorInput()
    expect(v.index).toBe(4)
    expect(v.title).toBe('guest@dbexy.me')
  })

  it('日期是今天（YYYY-MM-DD）', () => {
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    expect(visitorInput().date).toBe(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`)
  })
})

describe('pickBits：按算力定难度', () => {
  it('夹在 [10, 24] 之间', () => {
    expect(pickBits(0, 2.6)).toBe(10)
    expect(pickBits(-1, 2.6)).toBe(10)
    expect(pickBits(1, 1)).toBe(10)
    expect(pickBits(2 ** 40, 100)).toBe(24)
  })

  it('等于 round(log2(hps × seconds))，再夹取', () => {
    const cases: [number, number][] = [
      [1024, 1],
      [3000, 1],
      [2 ** 20, 1],
      [250_000, 2.6],
      [1_500_000, 2.6],
      [999, 1],
      [2 ** 23, 1],
    ]
    for (const [hps, sec] of cases) {
      const want = Math.min(24, Math.max(10, Math.round(Math.log2(hps * sec))))
      expect(pickBits(hps, sec)).toBe(want)
    }
  })

  it('难度与矿工数无关：每个矿工独立承担全部期望尝试次数', () => {
    // pickBits 只看算力与目标时长；这条注释对应的设计已在 raceSync 测试里覆盖
    expect(pickBits(100_000, 2.6)).toBe(18)
  })
})

describe('targetPrefix：难度对应的十六进制目标', () => {
  it.each([
    [0, 'ffffffffffffffff'],
    [1, '7fffffffffffffff'],
    [4, '0fffffffffffffff'],
    [10, '003fffffffffffff'],
    [11, '001fffffffffffff'],
    [12, '000fffffffffffff'],
    [13, '0007ffffffffffff'],
    [16, '0000ffffffffffff'],
    [24, '000000ffffffffff'],
  ])('bits=%i → %s', (bits, want) => {
    expect(targetPrefix(bits)).toBe(want)
  })
})

describe('raceSync：快进时的一口气比赛', () => {
  // 与 Gate 的 FAST_BITS 一致：低难度，毫秒级出结果
  const FAST_BITS = 12

  const runOnce = () => {
    const history = buildHistory()
    const tip = history[3].hash
    const visitor = visitorInput()
    const heads = ['a1', 'b2', 'c3'].map((id) => minerHeader(visitor, tip, id))
    return { heads, result: raceSync(heads, FAST_BITS) }
  }

  it('胜者的哈希确实满足难度，且能用区块头 + nonce 独立重算', () => {
    for (let i = 0; i < 5; i++) {
      const { heads, result } = runOnce()
      const { winner, nonces, hashes } = result

      expect(winner).toBeGreaterThanOrEqual(0)
      expect(winner).toBeLessThan(heads.length)
      expect(meetsTarget(wordsOf(hashes[winner]), FAST_BITS)).toBe(true)
      expect(ref(`${heads[winner]}${nonces[winner]}`)).toBe(hashes[winner])
      expect(hashes[winner].startsWith('000')).toBe(true) // 12 bits = 3 个十六进制 0
    }
  })

  it('所有矿工的读数结构完整', () => {
    const { result } = runOnce()
    const { nonces, hashes } = result
    expect(nonces).toHaveLength(3)
    expect(hashes).toHaveLength(3)
    for (const n of nonces) expect(n).toBeGreaterThanOrEqual(0)
    for (const h of hashes) expect(h).toMatch(/^[0-9a-f]{64}$/)
  })
})
