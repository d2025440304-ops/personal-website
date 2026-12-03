import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * QuickTranslate 迷你功能演示
 * 还原仓库里的核心机制：四个翻译端点同时请求、谁先成功用谁并取消其余请求；
 * 失败的端点进入 60 秒冷却队列，冷却期间自动跳过。
 */

type Direction = 'en-zh' | 'zh-en'

type EndpointId = 'ldfy' | 'google' | 'google-mobile' | 'mymemory'

type EndpointStatus = 'idle' | 'racing' | 'won' | 'canceled' | 'failed' | 'cooldown'

type EndpointState = {
  id: EndpointId
  name: string
  status: EndpointStatus
  ms: number | null
  /** 冷却到期时间戳（ms） */
  cooldownUntil: number
  /** 是否被用户手动置为故障 */
  broken: boolean
}

type Preset = {
  en: string
  zh: string
}

const PRESETS: Preset[] = [
  { en: 'QuickTranslate', zh: '快速翻译' },
  { en: 'Zero-allocation SHA-256', zh: '零分配 SHA-256 哈希' },
  { en: 'Keep focus on the current window', zh: '不抢走当前窗口的焦点' },
  { en: 'Three-way quicksort skips duplicates', zh: '三路快排跳过相等的重复区间' },
]

const INITIAL_ENDPOINTS: EndpointState[] = [
  { id: 'ldfy', name: 'LDFY', status: 'idle', ms: null, cooldownUntil: 0, broken: false },
  { id: 'google', name: 'Google', status: 'idle', ms: null, cooldownUntil: 0, broken: false },
  { id: 'google-mobile', name: 'Google Mobile', status: 'idle', ms: null, cooldownUntil: 0, broken: false },
  { id: 'mymemory', name: 'MyMemory', status: 'idle', ms: null, cooldownUntil: 0, broken: false },
]

const COOLDOWN_MS = 60_000

const STATUS_LABEL: Record<EndpointStatus, string> = {
  idle: '待命',
  racing: '请求中',
  won: '竞速胜出',
  canceled: '已取消',
  failed: '请求失败',
  cooldown: '冷却跳过',
}

function lookupTranslation(text: string, dir: Direction): { output: string; matched: boolean } {
  const clean = text.trim()
  if (!clean) return { output: '', matched: true }
  const lower = clean.toLowerCase()
  const hit = PRESETS.find((p) => (dir === 'en-zh' ? p.en.toLowerCase() === lower : p.zh === clean))
  if (hit) {
    return { output: dir === 'en-zh' ? hit.zh : hit.en, matched: true }
  }
  return {
    output:
      dir === 'en-zh'
        ? `「${clean}」的本地演示译文（真实应用会调用胜出端点返回实时结果）`
        : `Demo translation for "${clean}" (live app returns the fastest endpoint result)`,
    matched: false,
  }
}

function QuickTranslateDemo() {
  const [dir, setDir] = useState<Direction>('en-zh')
  const [input, setInput] = useState(PRESETS[0].en)
  const [output, setOutput] = useState(PRESETS[0].zh)
  const [winnerName, setWinnerName] = useState<string | null>('Google')
  const [winnerMs, setWinnerMs] = useState<number | null>(118)
  const [endpoints, setEndpoints] = useState<EndpointState[]>(INITIAL_ENDPOINTS)
  const [now, setNow] = useState(() => Date.now())
  const [copied, setCopied] = useState(false)

  const timersRef = useRef<number[]>([])
  const runIdRef = useRef(0)
  const copyTimerRef = useRef(0)

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id)
    timersRef.current = []
  }, [])

  useEffect(() => clearTimers, [clearTimers])
  // 复制反馈的定时器独立跟踪：连点不叠加，卸载不漏清
  useEffect(() => () => window.clearTimeout(copyTimerRef.current), [])

  // 只要有端点处于冷却中，每 500ms 刷新倒计时；冷却到期把端点归位「待命」，
  // 否则状态会永久停在「冷却跳过」，恢复队列按钮也随之消失
  const hasCooldown = endpoints.some((e) => e.cooldownUntil > now)
  useEffect(() => {
    if (!hasCooldown) return
    const id = window.setInterval(() => {
      const ts = Date.now()
      setNow(ts)
      setEndpoints((prev) => {
        if (!prev.some((e) => e.status === 'cooldown' && e.cooldownUntil <= ts)) return prev
        return prev.map((e) =>
          e.status === 'cooldown' && e.cooldownUntil <= ts ? { ...e, status: 'idle' } : e,
        )
      })
    }, 500)
    return () => window.clearInterval(id)
  }, [hasCooldown])

  const startRace = useCallback(
    (text: string, nextDir: Direction, snapshot?: EndpointState[]) => {
      clearTimers()
      const runId = ++runIdRef.current
      const startAt = Date.now()
      setNow(startAt)
      setCopied(false)

      const base = snapshot ?? endpoints
      let won = false
      const activeIds: EndpointId[] = []

      setEndpoints(
        base.map((ep) => {
          if (ep.cooldownUntil > startAt) {
            return { ...ep, status: 'cooldown', ms: null }
          }
          if (ep.broken) {
            return { ...ep, status: 'racing', ms: null }
          }
          activeIds.push(ep.id)
          return { ...ep, status: 'racing', ms: null }
        }),
      )

      const anyBroken = base.filter((e) => e.broken && e.cooldownUntil <= startAt)
      for (const ep of anyBroken) {
        const failDelay = 90 + Math.floor(Math.random() * 110)
        const tid = window.setTimeout(() => {
          if (runId !== runIdRef.current) return
          const ts = Date.now()
          setNow(ts)
          setEndpoints((prev) =>
            prev.map((item) =>
              item.id === ep.id
                ? { ...item, status: 'failed', ms: failDelay, cooldownUntil: ts + COOLDOWN_MS }
                : item,
            ),
          )
        }, failDelay)
        timersRef.current.push(tid)
      }

      if (activeIds.length === 0) {
        setWinnerName(null)
        setWinnerMs(null)
        setOutput('所有端点均处于故障或冷却中，请恢复队列后重试')
        return
      }

      for (const id of activeIds) {
        const latency = 95 + Math.floor(Math.random() * 260)
        const tid = window.setTimeout(() => {
          if (runId !== runIdRef.current || won) return
          won = true
          const { output: translated } = lookupTranslation(text, nextDir)
          setOutput(translated)
          const winEp = base.find((e) => e.id === id)
          setWinnerName(winEp?.name ?? id)
          setWinnerMs(latency)

          setEndpoints((prev) =>
            prev.map((item) => {
              if (item.id === id) return { ...item, status: 'won', ms: latency }
              if (item.status === 'racing') return { ...item, status: 'canceled', ms: null }
              return item
            }),
          )
        }, latency)
        timersRef.current.push(tid)
      }
    },
    [clearTimers, endpoints],
  )

  const toggleDirection = () => {
    const nextDir: Direction = dir === 'en-zh' ? 'zh-en' : 'en-zh'
    const matched = PRESETS.find((p) => (dir === 'en-zh' ? p.en === input : p.zh === input))
    const nextInput = matched ? (nextDir === 'en-zh' ? matched.en : matched.zh) : input
    setDir(nextDir)
    setInput(nextInput)
    startRace(nextInput, nextDir)
  }

  const pickPreset = (p: Preset) => {
    const nextText = dir === 'en-zh' ? p.en : p.zh
    setInput(nextText)
    startRace(nextText, dir)
  }

  const toggleBroken = (id: EndpointId) => {
    const nextList = endpoints.map((ep) => {
      if (ep.id !== id) return ep
      const nextBroken = !ep.broken
      return {
        ...ep,
        broken: nextBroken,
        cooldownUntil: nextBroken ? Date.now() + COOLDOWN_MS : 0,
        status: nextBroken ? ('cooldown' as const) : ('idle' as const),
        ms: null,
      }
    })
    setNow(Date.now())
    setEndpoints(nextList)
  }

  const recoverAll = () => {
    setEndpoints((prev) =>
      prev.map((ep) => ({ ...ep, broken: false, cooldownUntil: 0, status: 'idle', ms: null })),
    )
  }

  const copyOutput = async () => {
    if (!output) return
    try {
      await navigator.clipboard?.writeText(output)
      setCopied(true)
      window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // 忽略剪贴板权限拒绝
    }
  }

  const anyDown = endpoints.some((e) => e.broken || e.cooldownUntil > now)

  return (
    <div className="frame demo demo--qt" aria-label="QuickTranslate 并发竞速互动演示">
      <div className="demo__head">
        <button type="button" className="demo__dir" onClick={toggleDirection}>
          {dir === 'en-zh' ? 'English → 中文' : '中文 → English'}
        </button>

        <div className="demo__actions">
          {anyDown && (
            <button type="button" className="demo__pill" onClick={recoverAll}>
              恢复队列
            </button>
          )}
          <button
            type="button"
            className="demo__pill demo__pill--primary"
            onClick={() => startRace(input, dir)}
          >
            立即翻译
          </button>
        </div>
      </div>

      <div className="demo__presets" role="group" aria-label="预设例句">
        {PRESETS.map((p) => {
          const label = dir === 'en-zh' ? p.en : p.zh
          const active = input === label
          return (
            <button
              key={p.en}
              type="button"
              className={`demo__chip ${active ? 'demo__chip--active' : ''}`}
              onClick={() => pickPreset(p)}
            >
              {label}
            </button>
          )
        })}
      </div>

      <div className="qt__grid">
        <label className="qt__box">
          <span className="qt__label">原句</span>
          <textarea
            className="qt__textarea"
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入任意短句，点「立即翻译」触发四路竞速"
          />
        </label>

        <div className="qt__box qt__box--out">
          <div className="qt__out-head">
            <span className="qt__label">
              译文
              {winnerName && winnerMs !== null && (
                <span className="qt__winner">
                  {winnerName} {winnerMs} ms
                </span>
              )}
            </span>
            <button type="button" className="demo__mini-btn" onClick={copyOutput}>
              {copied ? '已复制' : '复制'}
            </button>
          </div>
          <p className="qt__output" aria-live="polite">
            {output || '等待翻译'}
          </p>
        </div>
      </div>

      <div className="qt__race" aria-label="四端点并发竞速状态">
        {endpoints.map((ep) => {
          const coolingSec = Math.max(0, Math.ceil((ep.cooldownUntil - now) / 1000))
          const isCooling = coolingSec > 0
          const effectiveStatus: EndpointStatus =
            isCooling && ep.status !== 'failed' ? 'cooldown' : ep.status
          return (
            <div className={`qt__ep qt__ep--${effectiveStatus}`} key={ep.id}>
              <span className="qt__ep-name">{ep.name}</span>
              <span className="qt__ep-track" aria-hidden="true">
                <span className="qt__ep-fill" />
              </span>
              <span className="qt__ep-state">
                {effectiveStatus === 'won' && ep.ms !== null
                  ? `${ep.ms} ms 胜出`
                  : isCooling
                    ? `冷却 ${coolingSec}s`
                    : STATUS_LABEL[effectiveStatus]}
              </span>
              <button
                type="button"
                className={`demo__mini-btn ${ep.broken ? 'demo__mini-btn--warn' : ''}`}
                onClick={() => toggleBroken(ep.id)}
              >
                {ep.broken ? '已设故障' : '模拟故障'}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default QuickTranslateDemo
