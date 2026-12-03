import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createPrefixHasher, sha256, toHex } from './components/sha256'

/**
 * SHA-256 的测试策略：拿 Node 自带的 crypto 当独立参照实现，
 * 所有向量都同时对比官方测试向量（FIPS 180-4）和 ref() 的结果。
 */

const ref = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')

/** 被测实现的十六进制输出 */
const hex = (s: string) => toHex(sha256(s))

/** 确定性伪随机（mulberry32），保证随机用例每次运行都一样 */
function prng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('sha256：FIPS 180-4 官方测试向量', () => {
  it('空串', () => {
    expect(hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  })

  it('单块消息 "abc"', () => {
    expect(hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('双块消息（448 位，正好跨块）', () => {
    const msg = 'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'
    expect(hex(msg)).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1')
  })

  it('百万个 "a"（长消息压测）', () => {
    expect(hex('a'.repeat(1_000_000))).toBe(
      'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
    )
  })
})

describe('sha256：填充边界', () => {
  // 消息长度落在 55/56/63/64/65（及第二块的 119/120/127/128）时，
  // 填充会从 1 块切换到 2 块、从 2 块切换到 3 块，是最容易写错的地方。
  // 把 0..200 的每个长度都扫一遍。
  it('ASCII：每个长度 0..200 都与参照实现一致', () => {
    for (let len = 0; len <= 200; len++) {
      const s = 'x'.repeat(len)
      expect(hex(s)).toBe(ref(s))
    }
  })

  it('多字节字符（UTF-8 编码长度不同于字符数）', () => {
    const samples = ['中', '中'.repeat(21), '中'.repeat(22), '密码学✓', '🚀'.repeat(33), 'a中🚀混合'.repeat(17)]
    for (const s of samples) expect(hex(s)).toBe(ref(s))
  })

  it('随机内容、随机长度（种子固定，可复现）', () => {
    const rand = prng(0xc0ffee)
    const charset = 'abc中🚀\n\0xff'
    for (let i = 0; i < 60; i++) {
      const len = Math.floor(rand() * 300)
      let s = ''
      for (let j = 0; j < len; j++) s += charset[Math.floor(rand() * charset.length)]
      expect(hex(s)).toBe(ref(s))
    }
  })
})

describe('toHex', () => {
  it('输出 64 位小写十六进制', () => {
    expect(hex('abc')).toMatch(/^[0-9a-f]{64}$/)
  })

  it('前导零不会被吞掉', () => {
    // 空串哈希以 e3 开头，找一个真以前导零开头的结果：全 0 词
    const zeros = new Uint32Array(8)
    expect(toHex(zeros)).toBe('0'.repeat(64))
  })

  it.each([
    [0x00000000, '00000000'],
    [0xffffffff, 'ffffffff'],
    [0x01234567, '01234567'],
    [0x89abcdef, '89abcdef'],
  ])('uint32 0x%s 按 8 位小写十六进制输出', (word, expected) => {
    const words = new Uint32Array(8)
    words[0] = word
    expect(toHex(words).slice(0, 8)).toBe(expected)
  })
})

describe('createPrefixHasher：挖矿用的 midstate 哈希器', () => {
  // 挖矿时每个区块头固定、只有 nonce 变化；hasher 必须和无优化的
  // sha256(prefix + String(nonce)) 逐位一致，否则链的验证就断了。

  const prefixes = [
    '', // 空前缀：midstate 就是初始状态
    'x',
    'x'.repeat(55), // 前缀 + 1~2 位 nonce 正好卡在第一块边界
    'x'.repeat(63),
    'x'.repeat(64), // 恰好一个完整块进 midstate
    'x'.repeat(65), // midstate 一块 + 尾部 1 字节
    'x'.repeat(128),
    'x'.repeat(200), // 多块 midstate
    '0\n2025-12-16\nDataStructure_Employment\n' + '0'.repeat(64) + '\n', // 真实区块头（含换行）
    '中'.repeat(21), // 63 字节的多字节前缀
    '🚀'.repeat(40), // 160 字节
  ]

  const nonces = [0, 1, 5, 9, 10, 99, 100, 12345, 999_999, 2 ** 31, 2 ** 44 + 17, Number.MAX_SAFE_INTEGER]

  it('与完整 sha256(prefix + String(nonce)) 逐位一致', () => {
    for (const prefix of prefixes) {
      const hasher = createPrefixHasher(prefix)
      for (const nonce of nonces) {
        expect(toHex(hasher.hash(nonce))).toBe(ref(`${prefix}${nonce}`))
      }
    }
  })

  it('nonce 连续递增时结果独立、无状态污染（挖矿的真实使用方式）', () => {
    const hasher = createPrefixHasher('x'.repeat(63))
    let prev = ''
    for (let nonce = 0; nonce < 2000; nonce++) {
      const h = toHex(hasher.hash(nonce))
      expect(h).toBe(ref('x'.repeat(63) + String(nonce)))
      expect(h).not.toBe(prev) // 不同输入不可能得到同一哈希
      prev = h
    }
  })

  it('覆盖所有连续十进制进位边界并与 Node crypto 逐位一致', () => {
    const ranges: [number, number][] = [
      [8, 12],
      [98, 102],
      [998, 1002],
      [9998, 10002],
    ]
    for (const [start, end] of ranges) {
      const hasher = createPrefixHasher('carry:')
      for (let nonce = start; nonce <= end; nonce++) {
        expect(toHex(hasher.hash(nonce))).toBe(ref(`carry:${nonce}`))
      }
    }
  })

  it('跳号后继续顺序递增仍保持正确', () => {
    const prefix = 'jump:'.repeat(12)
    const hasher = createPrefixHasher(prefix)
    for (const nonce of [98, 99, 100, 103, 104, 999, 1000, 1001, 42, 43, 44]) {
      expect(toHex(hasher.hash(nonce))).toBe(ref(`${prefix}${nonce}`))
    }
  })

  it('nonce 跨越 55→56→57 字节 SHA-256 填充边界', () => {
    const prefix = 'x'.repeat(53)
    const hasher = createPrefixHasher(prefix)
    for (const [nonce, length] of [[9, 54], [10, 55], [99, 55], [100, 56], [999, 56], [1000, 57]]) {
      expect(`${prefix}${nonce}`).toHaveLength(length)
      expect(toHex(hasher.hash(nonce))).toBe(ref(`${prefix}${nonce}`))
    }
  })

  it('支持外部传入 out 缓冲且复用不串数据', () => {
    const hasher = createPrefixHasher('block header\n')
    const out = new Uint32Array(8)
    hasher.hash(7, out)
    expect(toHex(out)).toBe(ref('block header\n7'))
    hasher.hash(12345, out) // 覆写同一个缓冲
    expect(toHex(out)).toBe(ref('block header\n12345'))
    hasher.hash(7, out) // 换回来还能对
    expect(toHex(out)).toBe(ref('block header\n7'))
  })

  it('不带 out 参数时重复调用结果稳定', () => {
    const hasher = createPrefixHasher('p')
    expect(toHex(hasher.hash(42))).toBe(toHex(hasher.hash(42)))
    expect(toHex(hasher.hash(42))).toBe(ref('p42'))
  })

  it('非法 nonce（负数/非整数/超 MAX_SAFE_INTEGER）显式拒绝，且不污染后续调用', () => {
    const hasher = createPrefixHasher('carry:')
    for (const bad of [-1, -42, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => hasher.hash(bad)).toThrow(RangeError)
    }
    // 曾经的回归：hash(-1) 走完整路径后 lastNonce=-1，紧接 hash(0) 会被误判为顺序递增，
    // 在前缀缓冲里做十进制进位、永久污染这个 hasher。拒绝非法输入后必须仍然正确。
    expect(toHex(hasher.hash(0))).toBe(ref('carry:0'))
    expect(toHex(hasher.hash(1))).toBe(ref('carry:1'))
    expect(toHex(hasher.hash(9))).toBe(ref('carry:9'))
    expect(toHex(hasher.hash(10))).toBe(ref('carry:10'))
  })
})
