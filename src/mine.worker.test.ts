import { describe, expect, it, vi } from 'vitest'
import './components/mine.worker'
import type { MineWorkerMessage, MineWorkerRequest } from './components/mine.worker'
import { meetsTarget } from './components/chain'
import { sha256, toHex } from './components/sha256'

/**
 * 挖矿 Worker 的协议测试：Worker 代码是「挂到 globalThis 上的消息处理函数」，
 * 在 Node 里直接调用它并替换 postMessage 收消息，验证完整流程：
 *   校准算力 → progress 节奏推送进度 → won 收尾（带胜者与最终难度）→ 消息流终止
 *
 * 两段式设计（正好覆盖 runToken 的"新请求作废旧循环"机制）：
 *   第一段：24 位难度——实际上不可能在几十毫秒内挖到，先观察 progress 协议；
 *           万一真撞上了（概率 <1%），同样按 won 的规则完整验证，测试不抖。
 *   第二段：快难度重开一局——旧循环必须被 token 打断，won 之后消息流必须安静。
 *
 * 用真实计时器：校准循环依赖 performance.now 的真实流逝。
 */

type Handler = (e: { data: MineWorkerRequest }) => void

const handler = () => (globalThis as unknown as { onmessage: Handler }).onmessage

/** won 消息的完整验证：胜者、PoW、可独立重算（bits 下限由各用例自行断言） */
function verifyWon(msg: MineWorkerMessage & { type: 'won' }, heads: string[]) {
  expect(msg.winner).toBeGreaterThanOrEqual(0)
  expect(msg.winner).toBeLessThan(heads.length)
  expect(msg.rate).toBeGreaterThan(0)
  expect(msg.foundMs).not.toBeNull()
  expect(msg.nonces).toHaveLength(heads.length)
  expect(msg.hashes).toHaveLength(heads.length)
  for (const h of msg.hashes) expect(h).toMatch(/^[0-9a-f]{64}$/)

  // 胜者的哈希满足当时难度的 PoW
  const words = new Uint32Array(8)
  for (let i = 0; i < 8; i++) words[i] = parseInt(msg.hashes[msg.winner!].slice(i * 8, i * 8 + 8), 16)
  expect(meetsTarget(words, msg.bits)).toBe(true)

  // 胜者的哈希能用「区块头 + nonce」独立重算
  const w = msg.winner!
  expect(toHex(sha256(`${heads[w]}${msg.nonces[w]}`))).toBe(msg.hashes[w])

  // 回归：won 消息里每个矿工（含败者）的 hash 都对齐其当前 nonce，读数可独立验证
  for (let k = 0; k < heads.length; k++) {
    expect(toHex(sha256(`${heads[k]}${msg.nonces[k]}`))).toBe(msg.hashes[k])
  }
}

describe('挖矿 Worker 消息协议', () => {
  it('progress → won → 静默；胜者哈希满足难度且可独立重算', async () => {
    const posted: MineWorkerMessage[] = []
    const original = window.postMessage
    window.postMessage = ((msg: MineWorkerMessage) => {
      posted.push(msg)
    }) as typeof window.postMessage

    try {
      const heads = ['head-a\n', 'head-b\n', 'head-c\n']
      const send = (req: Omit<MineWorkerRequest, 'heads'>) => handler()({ data: { heads, ...req } })

      // ── 第一段：24 位难度（pickBits 上限），观察 progress 协议 ──
      send({
        mineSeconds: 1e9, // bits 直接夹到 24，第一段里几乎不可能挖到
        retargetAfterMs: 1e9,
        retargetEveryMs: 1e9,
        fastBits: 8,
      })

      await vi.waitFor(
        () => {
          expect(posted.length).toBeGreaterThan(0)
        },
        { timeout: 3000, interval: 5 },
      )

      const first = posted[0]
      if (first.type === 'won') {
        // 24 位也能撞上：概率 <1%，但同样是合法协议，完整验证后直接收尾
        verifyWon(first as MineWorkerMessage & { type: 'won' }, heads)
        return
      }

      expect(first.type).toBe('progress')
      expect(first.winner).toBeNull()
      expect(first.foundMs).toBeNull()
      expect(first.nonces.every((n) => n >= 0)).toBe(true)
      expect(first.hashes.every((h) => /^[0-9a-f]{64}$/.test(h))).toBe(true)
      expect(first.rate).toBeGreaterThan(0)

      // 回归：progress 消息里每个矿工的 hash 必须是其当前 nonce 的哈希，
      // 而不是「上一个 nonce 的哈希」（曾经败者的读数落后一格）
      for (let k = 0; k < heads.length; k++) {
        expect(toHex(sha256(`${heads[k]}${first.nonces[k]}`))).toBe(first.hashes[k])
      }

      // ── 第二段：快难度重开一局，token 递增，旧循环必须停摆 ──
      // 边界要在发送前记：新请求的处理里第一拍 step() 是同步的，可能当场就 post
      const phase2Start = posted.length
      send({
        mineSeconds: 0.002, // 期望尝试次数 ≈ rate × 0.002 → 难度 10~13 bits，毫秒级
        retargetAfterMs: 80, // 超时保底：快速降难度，保证秒级内出块
        retargetEveryMs: 30,
        fastBits: 8,
      })
      // 新请求的 nonce 从 0 重新计，单调性分段验证

      await vi.waitFor(
        () => {
          expect(posted.at(-1)?.type).toBe('won')
        },
        { timeout: 5000, interval: 10 },
      )

      // 消息流以 won 收尾
      const won = posted.at(-1) as MineWorkerMessage & { type: 'won' }
      verifyWon(won, heads)

      // won 之前的消息都是 progress，且没有胜者
      for (const m of posted.slice(0, -1)) {
        expect(m.type).toBe('progress')
        expect(m.winner).toBeNull()
      }

      // 每个矿工的 nonce 只增不减（两局各自单调）
      const checkMonotone = (from: number, to: number) => {
        for (let k = 0; k < heads.length; k++) {
          for (let i = from + 1; i < to; i++) {
            expect(posted[i].nonces[k]).toBeGreaterThanOrEqual(posted[i - 1].nonces[k])
          }
        }
      }
      checkMonotone(0, phase2Start)
      checkMonotone(phase2Start, posted.length)

      // ── 第三段：won 之后消息流必须安静（旧循环已被 token 作废）──
      // 若 runToken 失效，24 位那局的循环会每 45ms 继续推 progress，这里就会抓到
      const countAtWon = posted.length
      await new Promise((resolve) => setTimeout(resolve, 150))
      expect(posted.length).toBe(countAtWon)
    } finally {
      window.postMessage = original
    }
  })
})

describe('挖矿 Worker：难度递减规则', () => {
  // retargetAfterMs 之后每隔 retargetEveryMs 把难度下调 2 位，最低不低于 fastBits。
  // 用可控的假 performance.now 让校准与节流完全确定（校准 rate ≈ 160 H/s）。
  it('难度按 2 位递减、以 fastBits 为下限，递减后出块', async () => {
    let fakeNow = 0
    vi.spyOn(performance, 'now').mockImplementation(() => (fakeNow += 5))

    const posted: MineWorkerMessage[] = []
    const original = window.postMessage
    window.postMessage = ((msg: MineWorkerMessage) => {
      posted.push(msg)
    }) as typeof window.postMessage

    try {
      const heads = ['h1\n', 'h2\n', 'h3\n']
      handler()({
        data: {
          heads,
          mineSeconds: 1e9, // 难度直接夹到 24 位，先保证挖不到
          retargetAfterMs: 100,
          retargetEveryMs: 50,
          fastBits: 6,
        },
      })

      await vi.waitFor(
        () => {
          expect(posted.at(-1)?.type).toBe('won')
        },
        { timeout: 3000, interval: 10 },
      )

      const bitsSeq = [...new Set(posted.map((m) => m.bits))]
      // 规则：从 24 起步，每次恰好下调 2 位，永远不低于 fastBits
      expect(bitsSeq[0]).toBe(24)
      for (let i = 1; i < bitsSeq.length; i++) {
        expect(bitsSeq[i]).toBe(bitsSeq[i - 1] - 2)
      }
      expect(Math.min(...bitsSeq)).toBeGreaterThanOrEqual(6)

      const won = posted.at(-1) as MineWorkerMessage & { type: 'won' }
      // 出块发生在当时已到达的难度上（降到 6 还是 8 才出块取决于时序，都是合法的）
      expect(won.bits).toBe(bitsSeq.at(-1))
      verifyWon(won, heads)

      // 出块前全部是 progress：高难度下不可能瞬间出块
      for (const m of posted.slice(0, -1)) expect(m.type).toBe('progress')
    } finally {
      window.postMessage = original
    }
  })

  it('fastBits 更高时下限同步抬高', async () => {
    let fakeNow = 0
    vi.spyOn(performance, 'now').mockImplementation(() => (fakeNow += 5))

    const posted: MineWorkerMessage[] = []
    const original = window.postMessage
    window.postMessage = ((msg: MineWorkerMessage) => {
      posted.push(msg)
    }) as typeof window.postMessage

    try {
      const heads = ['k1\n', 'k2\n']
      handler()({
        data: {
          heads,
          mineSeconds: 1e9,
          retargetAfterMs: 100,
          retargetEveryMs: 50,
          fastBits: 16, // 2^16 次期望尝试，真算力毫秒级出块
        },
      })

      await vi.waitFor(
        () => {
          expect(posted.at(-1)?.type).toBe('won')
        },
        { timeout: 3000, interval: 10 },
      )

      const won = posted.at(-1) as MineWorkerMessage & { type: 'won' }
      expect(won.bits).toBe(16)
      for (const m of posted) expect(m.bits).toBeGreaterThanOrEqual(16)
      verifyWon(won, heads)
    } finally {
      window.postMessage = original
    }
  })
})
