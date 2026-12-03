import { createPrefixHasher, toHex } from './sha256'
import { meetsTarget, pickBits } from './chain'

/**
 * 挖矿 Web Worker：把所有 SHA-256 哈希计算移出主线程，
 * 主线程只专注 60/120fps 渲染与镜头动画，消除算力争抢和 GC 卡顿。
 */

export type MineWorkerRequest = {
  heads: string[]
  mineSeconds: number
  retargetAfterMs: number
  retargetEveryMs: number
  fastBits: number
}

export type MineWorkerMessage = {
  type: 'progress' | 'won'
  nonces: number[]
  hashes: string[]
  bits: number
  rate: number
  winner: number | null
  foundMs: number | null
}

type WorkerScope = {
  onmessage: ((e: MessageEvent<MineWorkerRequest>) => void) | null
  postMessage: (msg: MineWorkerMessage) => void
}

const scope = globalThis as unknown as WorkerScope

// 进度推送间隔（约 22fps，数字清晰可读且几乎不占主线程渲染）
const REPORT_MS = 45
// 每次时间片工作时长，定期让出事件循环以便及时响应 terminate
const SLICE_MS = 12

/** 可复用的 xorshift32 伪随机源（热循环里替代 Math.random） */
function makeRng(seed: number): () => number {
  let s = seed | 0 || 0x9e3779b9
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

let runToken = 0
let closeActiveChannel: (() => void) | null = null

scope.onmessage = (e: MessageEvent<MineWorkerRequest>) => {
  const { heads, mineSeconds, retargetAfterMs, retargetEveryMs, fastBits } = e.data
  const token = ++runToken
  const n = heads.length
  const hashers = heads.map(createPrefixHasher)
  const nonces = heads.map(() => 0)
  const words = heads.map(() => new Uint32Array(8))

  // 先预热约 3ms 并丢弃结果：避免冷 JIT 低估算力，再用独立前缀测 25ms 定难度
  const warmHasher = createPrefixHasher(`${heads[0]}warmup`)
  const warmOut = new Uint32Array(8)
  const warmStart = performance.now()
  while (performance.now() - warmStart < 3) warmHasher.hash(0, warmOut)

  const calHasher = createPrefixHasher(`${heads[0]}calibrate`)
  const calOut = new Uint32Array(8)
  let probes = 0
  const calStart = performance.now()
  while (performance.now() - calStart < 25) {
    calHasher.hash(probes, calOut)
    probes++
  }
  const calElapsed = Math.max(1, performance.now() - calStart)
  const rate = Math.round(probes / (calElapsed / 1000))
  let bits = pickBits(rate, mineSeconds)

  // 初始化每个矿工的初始哈希用于首次展示
  for (let k = 0; k < n; k++) hashers[k].hash(0, words[k])

  const rand = makeRng((Math.random() * 2 ** 32) >>> 0)
  let turn = Math.floor(rand() * n)
  let lastRetarget = 0
  let lastReport = 0
  let upscaled = false
  const start = performance.now()

  // 下一拍：优先走 MessageChannel 零延迟让出（postMessage 是宏任务但不受 4ms 钳制），
  // 否则回退 setTimeout。每局一条独立通道：旧局在途消息只会叫醒旧 step，
  // 被 runToken 打断后不会再调度，也不会并入新局的循环
  closeActiveChannel?.()
  let schedule: () => void
  if (typeof MessageChannel !== 'undefined') {
    const channel = new MessageChannel()
    closeActiveChannel = () => {
      channel.port1.close()
      channel.port2.close()
    }
    channel.port1.onmessage = () => step()
    schedule = () => channel.port2.postMessage(0)
  } else {
    closeActiveChannel = null
    schedule = () => setTimeout(step, 0)
  }

  const step = () => {
    if (token !== runToken) {
      closeActiveChannel?.()
      return
    }
    const sliceStart = performance.now()
    let won = -1

    outer: do {
      const k = turn % n
      const burst = 16 + Math.floor(rand() * 48)
      const hasher = hashers[k]
      const out = words[k]
      for (let b = 0; b < burst; b++) {
        hasher.hash(nonces[k], out)
        if (meetsTarget(out, bits)) {
          won = k
          break outer
        }
        nonces[k]++
      }
      turn++
    } while (performance.now() - sliceStart < SLICE_MS)

    const now = performance.now()
    const elapsed = now - start

    if (won >= 0) {
      closeActiveChannel?.()
      // 每条消息里的 hash 都对齐当前 nonce（败者的 words 停在上一个 nonce 的哈希），读数可独立验证
      for (let k = 0; k < n; k++) hashers[k].hash(nonces[k], words[k])
      scope.postMessage({
        type: 'won',
        nonces: [...nonces],
        hashes: words.map(toHex),
        bits,
        rate,
        winner: won,
        foundMs: elapsed,
      })
      return
    }

    // 校准仍可能低估已经热起来的 JIT；用第一秒真实尝试次数把难度上调一次（绝不下调到这里）
    if (!upscaled && elapsed >= 1000) {
      upscaled = true
      const tried = nonces.reduce((sum, x) => sum + x, 0)
      const measuredRate = tried / (elapsed / 1000)
      const remainingSeconds = Math.max(0.6, mineSeconds - elapsed / 1000)
      const raisedBits = pickBits(measuredRate, remainingSeconds)
      if (raisedBits > bits) bits = raisedBits
    }

    if (elapsed > retargetAfterMs && elapsed - lastRetarget > retargetEveryMs) {
      bits = Math.max(fastBits, bits - 2)
      lastRetarget = elapsed
    }

    if (now - lastReport >= REPORT_MS) {
      lastReport = now
      for (let k = 0; k < n; k++) hashers[k].hash(nonces[k], words[k])
      scope.postMessage({
        type: 'progress',
        nonces: [...nonces],
        hashes: words.map(toHex),
        bits,
        rate,
        winner: null,
        foundMs: null,
      })
    }

    schedule()
  }

  step()
}
