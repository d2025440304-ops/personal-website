import { createPrefixHasher, sha256, toHex } from './sha256'

/**
 * 开场"作品哈希链"的数据与规则（纯数据 + 纯函数，不碰 DOM）
 *
 * 链上前四块是我的四个仓库，日期是各自的首次提交日期（git log 查得）；
 * 第五块是访客自己，进站时由网络里的几个矿工同时竞争：每个矿工把自己的 id 写进区块头，
 * 各算各的，谁先挖到谁胜出，所以胜者是真随机的。
 * 每块的哈希 = SHA-256(序号、日期、标题、上一块哈希[、矿工]、nonce)，
 * 挖矿就是不断换 nonce，直到哈希的前 N 位全是 0（工作量证明）。
 * 前四块的 nonce 是提前挖好写死的，进站时只需各算一次哈希即可验证。
 */

export type BlockInput = {
  index: number
  date: string
  title: string
}

export type Block = BlockInput & {
  prev: string
  nonce: number
  hash: string
  /** 挖出这一块的矿工；前四块是我提前挖好的，没有这一项 */
  miner?: string
}

/** 访客进站挖出 #4 后留下的轻量凭证，供主页页脚展示与回连 */
export type GuestReceipt = {
  index: number
  hash: string
  nonce: number
  miner: string
  bits: number
}

/** 前四块：我的仓库，按首次提交日期排列；nonce 是用同一套 sha256 离线挖出来的，满足 PREMINED_BITS */
const HISTORY: (BlockInput & { nonce: number })[] = [
  { index: 0, date: '2025-12-16', title: 'DataStructure_Employment', nonce: 44426 },
  { index: 1, date: '2026-07-09', title: 'Claude Code GUI', nonce: 151141 },
  { index: 2, date: '2026-08-16', title: 'QuickTranslate', nonce: 284313 },
  { index: 3, date: '2026-11-29', title: 'dbexy.me', nonce: 8677 },
]

/** 前四块的难度：哈希前 16 位为 0，也就是十六进制以 0000 开头 */
export const PREMINED_BITS = 16

/** 创世块之前没有"上一块"，用 64 个 0 代替 */
export const GENESIS_PREV = '0'.repeat(64)

/** 区块头：参与哈希的全部内容，按固定顺序用换行拼接 */
export function header(b: BlockInput, prev: string): string {
  return `${b.index}\n${b.date}\n${b.title}\n${prev}\n`
}

/** 候选区块头：在普通区块头后面再写上矿工 id，于是每个矿工算的是不同的题 */
export function minerHeader(b: BlockInput, prev: string, miner: string): string {
  return `${header(b, prev)}${miner}\n`
}

/** 哈希的前 bits 位是否全为 0；bits ≤ 32 只看第一个字，超过 32 位要跨字检查（移位不能对 32 取模回绕） */
export function meetsTarget(words: Uint32Array, bits: number): boolean {
  if (bits <= 0) return true
  if (bits < 32) return words[0] >>> (32 - bits) === 0
  if (words[0] !== 0) return false
  let rem = bits - 32
  for (let i = 1; rem > 0; i++, rem -= 32) {
    const w = words[i]
    if (rem >= 32 ? w !== 0 : w >>> (32 - rem) !== 0) return false
  }
  return true
}

/** 用写死的 nonce 依次算出前四块的哈希，顺手串起 prev 链 */
export function buildHistory(): Block[] {
  const out: Block[] = []
  let prev = GENESIS_PREV
  for (const b of HISTORY) {
    const hash = toHex(sha256(header(b, prev) + b.nonce))
    out.push({ ...b, prev, hash })
    prev = hash
  }
  return out
}

/** 访客区块：今天的日期 + 固定标题，接在第三块后面 */
export function visitorInput(): BlockInput {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    index: HISTORY.length,
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    title: 'guest@dbexy.me',
  }
}

/** 根据实测算力选难度：让期望耗时接近 seconds 秒（期望尝试次数 = 2^bits） */
export function pickBits(hashesPerSecond: number, seconds: number): number {
  const bits = Math.round(Math.log2(Math.max(1, hashesPerSecond * seconds)))
  return Math.min(24, Math.max(10, bits))
}

/** 难度 bits 对应的目标值（十六进制前 16 位），哈希必须小于它；用来展示 */
export function targetPrefix(bits: number): string {
  const full = Math.floor(bits / 4)
  const rest = bits % 4
  const head = '0'.repeat(full) + (rest ? (0xf >> rest).toString(16) : '')
  return head.padEnd(16, 'f')
}

export type RaceResult = {
  /** 胜出的矿工序号 */
  winner: number
  /** 每个矿工停下时的 nonce；胜者的就是中奖的 nonce */
  nonces: number[]
  /** 每个矿工最后一次算出的哈希 */
  hashes: string[]
}

/** 一口气比到底（快进、减弱动效时用）：各矿工轮流各试一次，谁先满足难度谁赢 */
export function raceSync(heads: string[], bits: number): RaceResult {
  const hashers = heads.map(createPrefixHasher)
  const nonces = heads.map(() => 0)
  const words = heads.map(() => new Uint32Array(8))
  // 不预先哈希 nonce 0：循环里每个矿工第一次轮到时自然会算自己的 nonce 0，避免重复哈希
  for (let k = Math.floor(Math.random() * heads.length); ; k = (k + 1) % heads.length) {
    hashers[k].hash(nonces[k], words[k])
    if (meetsTarget(words[k], bits)) {
      // 返回前把每个矿工的哈希对齐到当前 nonce：
      // 败者的 words 停在上一个 nonce 的哈希，极早期出块时未轮到的矿工 words 还是全零
      for (let j = 0; j < heads.length; j++) hashers[j].hash(nonces[j], words[j])
      return { winner: k, nonces, hashes: words.map(toHex) }
    }
    nonces[k]++
  }
}
