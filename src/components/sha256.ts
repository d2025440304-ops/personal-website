/**
 * SHA-256（FIPS 180-4）的最小实现，同步、零依赖。
 *
 * 为什么不用浏览器自带的 crypto.subtle.digest：
 *   1. 它只在安全上下文（HTTPS / localhost）可用，用 http:// 打开站点时直接是 undefined；
 *   2. 它是异步的，挖矿要连算几十万次，每次都等一个 Promise 开销太大。
 *
 * 针对挖矿场景提供 createPrefixHasher(prefix)：
 *   - 预先压缩前缀里完整的 64 字节块（midstate 缓存），后续只需压缩尾部 1~2 个块；
 *   - 复用字节缓冲与 8 字状态，每次哈希零堆分配，消除主线程/Worker GC 卡顿。
 */

// 前 64 个质数立方根小数部分的前 32 位
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

// 前 8 个质数平方根小数部分的前 32 位
const H0 = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
])

const encoder = new TextEncoder()
// 消息调度表在多次调用间复用，挖矿时不必每次都分配
const W = new Uint32Array(64)

// 字节值 → 两位十六进制串的查找表，toHex 每字节一次查表，不再 toString(16)
const HEX_LUT: string[] = new Array(256)
for (let i = 0; i < 256; i++) HEX_LUT[i] = i.toString(16).padStart(2, '0')

/** 压缩 buf[off..off+64) 这一个 64 字节块，原地更新 8 字状态 h */
function compress(h: Uint32Array, buf: Uint8Array, off: number) {
  const k = K
  const w = W
  for (let i = 0; i < 16; i++) {
    const j = off + (i << 2)
    w[i] = ((buf[j] << 24) | (buf[j + 1] << 16) | (buf[j + 2] << 8) | buf[j + 3]) >>> 0
  }
  for (let i = 16; i < 64; i++) {
    const w15 = w[i - 15]
    const w2 = w[i - 2]
    const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3)
    const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10)
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
  }

  let a = h[0]
  let b = h[1]
  let c = h[2]
  let d = h[3]
  let e = h[4]
  let f = h[5]
  let g = h[6]
  let hh = h[7]

  for (let i = 0; i < 64; i++) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))
    const ch = (e & f) ^ (~e & g)
    const t1 = (hh + S1 + ch + k[i] + w[i]) >>> 0
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))
    const maj = (a & b) ^ (a & c) ^ (b & c)
    const t2 = (S0 + maj) >>> 0
    hh = g
    g = f
    f = e
    e = (d + t1) >>> 0
    d = c
    c = b
    b = a
    a = (t1 + t2) >>> 0
  }

  h[0] = (h[0] + a) >>> 0
  h[1] = (h[1] + b) >>> 0
  h[2] = (h[2] + c) >>> 0
  h[3] = (h[3] + d) >>> 0
  h[4] = (h[4] + e) >>> 0
  h[5] = (h[5] + f) >>> 0
  h[6] = (h[6] + g) >>> 0
  h[7] = (h[7] + hh) >>> 0
}

/** 对字符串求 SHA-256，返回 8 个 32 位字（大端序） */
export function sha256(message: string): Uint32Array {
  const bytes = encoder.encode(message)
  const bitLen = bytes.length * 8
  const total = Math.ceil((bytes.length + 9) / 64) * 64
  const buf = new Uint8Array(total)
  buf.set(bytes)
  buf[bytes.length] = 0x80
  const hi = Math.floor(bitLen / 0x100000000)
  const lo = bitLen >>> 0
  buf[total - 8] = hi >>> 24
  buf[total - 7] = hi >>> 16
  buf[total - 6] = hi >>> 8
  buf[total - 5] = hi
  buf[total - 4] = lo >>> 24
  buf[total - 3] = lo >>> 16
  buf[total - 2] = lo >>> 8
  buf[total - 1] = lo

  const h = new Uint32Array(H0)
  for (let off = 0; off < total; off += 64) compress(h, buf, off)
  return h
}

export type PrefixHasher = {
  /** 计算 prefix + String(nonce) 的 SHA-256，结果写入复用缓冲 out 并返回 */
  hash: (nonce: number, out?: Uint32Array) => Uint32Array
}

// 非负整数转十进制 ASCII 字节的临时小数组（最多 16 位）
const DIGITS = new Uint8Array(16)

/**
 * 为固定区块头创建零分配哈希器：
 * 先把 prefix 中完整的 64 字节块压缩进 midstate，之后每次换 nonce 只补写十进制数字与尾部填充。
 */
export function createPrefixHasher(prefix: string): PrefixHasher {
  const bytes = encoder.encode(prefix)
  const fullBlocks = Math.floor(bytes.length / 64)
  const consumed = fullBlocks * 64
  const remLen = bytes.length - consumed

  const mid = new Uint32Array(H0)
  for (let off = 0; off < consumed; off += 64) compress(mid, bytes, off)

  // 尾部最多需要 2 个 64 字节块（remLen < 64，nonce 最多 16 字节，加 9 字节填充 <= 88 <= 128）
  const tail = new Uint8Array(128)
  tail.set(bytes.subarray(consumed), 0)
  const defaultOut = new Uint32Array(8)

  // 增量更新状态：nonce 每次 +1 时只做 O(1) 摊还的十进制进位，
  // 并只清理上次写脏、这次需要归零的字节，而不是每次 fill 整个尾部。
  let lastNonce = -2 // 初始值保证第一次调用一定走完整重写路径
  let prevDLen = -1 // 上次的十进制位数（决定 bitLen 字节是否要重写）
  let prevPos = 128 // 上次"数字 + 0x80"写到的位置（闭区间外）
  let prevNeedEnd = 0 // 上次保证为零的区间右端（即上次 totalTail - 8）
  let prevTotalTail = 0

  return {
    hash(nonce: number, out = defaultOut): Uint32Array {
      // 前置校验：负数/非整数/超 MAX_SAFE_INTEGER 会走错增量路径或写穿 DIGITS（16 位十进制上限），
      // 与其静默返回错哈希（负数还会污染前缀缓冲、破坏后续调用），不如显式拒绝。
      if (!Number.isInteger(nonce) || nonce < 0 || nonce > Number.MAX_SAFE_INTEGER) {
        throw new RangeError(`nonce 必须是 [0, 2^53) 内的整数，收到 ${nonce}`)
      }
      let dLen: number
      if (nonce === lastNonce + 1) {
        // 顺序 nonce：直接在 tail 里做十进制加一（摊还 O(1)）
        dLen = prevDLen
        let i = remLen + dLen - 1
        while (tail[i] === 57) {
          tail[i] = 48 // '9' → '0'，进位继续向高位走
          i--
        }
        if (i < remLen) {
          // 全 9（如 999→1000）：旧各位已被洗成 '0'，新最高位补 '0' 后再把最低旧位写 '1'
          tail[remLen + dLen] = 48
          tail[remLen] = 49
          dLen++
        } else {
          tail[i]++
        }
      } else {
        // 非顺序 nonce：完整重写十进制数字，保证 hash 纯函数、结果精确
        let n = nonce
        dLen = 0
        if (n === 0) {
          DIGITS[0] = 48
          dLen = 1
        } else {
          while (n > 0) {
            const q = Math.floor(n / 10)
            DIGITS[dLen++] = 48 + (n - q * 10)
            n = q
          }
        }
        for (let i = dLen - 1; i >= 0; i--) tail[remLen + (dLen - 1 - i)] = DIGITS[i]
      }

      const pos = remLen + dLen + 1
      tail[pos - 1] = 0x80

      const totalTail = pos <= 56 ? 64 : 128
      const needEnd = totalTail - 8
      // 只清理脏字节：上次写到 prevPos、上次清零到 prevNeedEnd
      if (pos < prevPos) tail.fill(0, pos, prevPos < needEnd ? prevPos : needEnd)
      if (needEnd > prevNeedEnd) tail.fill(0, pos > prevNeedEnd ? pos : prevNeedEnd, needEnd)

      // bitLen 只随 dLen 变化；totalTail 变化时长度字节位置也会移动，必须重写
      if (dLen !== prevDLen || totalTail !== prevTotalTail) {
        const bitLen = (consumed + remLen + dLen) * 8
        const hi = Math.floor(bitLen / 0x100000000)
        const lo = bitLen >>> 0
        tail[totalTail - 8] = hi >>> 24
        tail[totalTail - 7] = hi >>> 16
        tail[totalTail - 6] = hi >>> 8
        tail[totalTail - 5] = hi
        tail[totalTail - 4] = lo >>> 24
        tail[totalTail - 3] = lo >>> 16
        tail[totalTail - 2] = lo >>> 8
        tail[totalTail - 1] = lo
      }

      lastNonce = nonce
      prevDLen = dLen
      prevPos = pos
      prevNeedEnd = needEnd
      prevTotalTail = totalTail

      out[0] = mid[0]
      out[1] = mid[1]
      out[2] = mid[2]
      out[3] = mid[3]
      out[4] = mid[4]
      out[5] = mid[5]
      out[6] = mid[6]
      out[7] = mid[7]

      compress(out, tail, 0)
      if (totalTail === 128) compress(out, tail, 64)
      return out
    },
  }
}

/** 把 8 个 32 位字转成 64 位十六进制字符串（每字节查 HEX_LUT，4 次查表代替一次 toString） */
export function toHex(words: Uint32Array): string {
  let out = ''
  for (let i = 0; i < 8; i++) {
    const w = words[i]
    out += HEX_LUT[w >>> 24] + HEX_LUT[(w >>> 16) & 0xff] + HEX_LUT[(w >>> 8) & 0xff] + HEX_LUT[w & 0xff]
  }
  return out
}
