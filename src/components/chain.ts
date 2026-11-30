import { sha256, toHex } from './sha256'

/**
 * 开场"作品哈希链"的数据与规则（纯数据 + 纯函数，不碰 DOM）
 *
 * 链上前四块是我的四个仓库，日期是各自的首次提交日期（git log 查得）；
 * 第五块是访客自己，进站时现场挖矿。
 * 每块的哈希 = SHA-256(序号、日期、标题、上一块哈希、nonce)，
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

/** 哈希的前 bits 位是否全为 0（bits ≤ 32，只需看第一个字） */
export function meetsTarget(words: Uint32Array, bits: number): boolean {
  return bits <= 0 || words[0] >>> (32 - bits) === 0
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

/** 一口气挖到底（快进、减弱动效时用）：从 startNonce 开始找，返回满足难度的 nonce 和哈希 */
export function mineSync(head: string, bits: number, startNonce = 0): { nonce: number; hash: string } {
  let nonce = startNonce
  for (;;) {
    const words = sha256(head + nonce)
    if (meetsTarget(words, bits)) return { nonce, hash: toHex(words) }
    nonce++
  }
}
