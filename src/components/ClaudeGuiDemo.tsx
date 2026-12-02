import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'

/**
 * Claude Code GUI 迷你功能演示
 * 还原仓库里的核心机制：助手回复按节流增量写进 SQLite，
 * 流式输出中途崩溃时内存丢失，但已落盘部分可从 SQLite 无缝续写恢复。
 */

type SessionSpec = {
  id: string
  project: string
  prompt: string
  reply: string
  diffFile: string
  diffLines: { kind: 'ctx' | 'del' | 'add'; text: string }[]
}

const SESSIONS: SessionSpec[] = [
  {
    id: 'dbexy',
    project: 'dbexy.me',
    prompt: '把 SHA-256 挖矿改成 midstate 零分配，放进 Worker',
    reply:
      '已完成零分配改造：先将区块头前缀的完整 64 字节块预先压缩进 midstate，每次换 nonce 只需原地写十进制字节并压缩尾块，再通过 mine.worker.ts 移出主线程，主画面稳定保持 60fps。',
    diffFile: 'src/components/sha256.ts',
    diffLines: [
      { kind: 'ctx', text: '@@ -31,6 +31,14 @@ export function sha256(message: string)' },
      { kind: 'del', text: '- const bytes = encoder.encode(head + nonce)' },
      { kind: 'add', text: '+ export function createPrefixHasher(prefix: string) {' },
      { kind: 'add', text: '+   const mid = new Uint32Array(H0)' },
      { kind: 'add', text: '+   for (let off = 0; off < consumed; off += 64) compress(mid, bytes, off)' },
      { kind: 'add', text: '+   return { hash(nonce: number, out = defaultOut) { ... } }' },
      { kind: 'add', text: '+ }' },
    ],
  },
  {
    id: 'quicktrans',
    project: 'QuickTrans_macOS',
    prompt: '给翻译端点加上 60 秒失败冷却队列',
    reply:
      '已在路由调度器补上熔断冷却：四个端点并发竞速时，任一端点报错立即记录 cooldownUntil = now + 60s，后续请求自动跳过冷却中的节点，60 秒到期后自动重新加入竞速队列。',
    diffFile: 'Sources/TranslatorRouter.swift',
    diffLines: [
      { kind: 'ctx', text: '@@ -42,5 +42,10 @@ func raceTranslate(_ text: String) async' },
      { kind: 'del', text: '- let candidates = endpoints' },
      { kind: 'add', text: '+ let now = Date()' },
      { kind: 'add', text: '+ let candidates = endpoints.filter { $0.cooldownUntil <= now }' },
      { kind: 'add', text: '+ if case .failure = result { markCooldown(ep, seconds: 60) }' },
    ],
  },
]

type RunStatus = 'idle' | 'streaming' | 'crashed' | 'done'

function ClaudeGuiDemo() {
  const [sessionIdx, setSessionIdx] = useState(0)
  const [status, setStatus] = useState<RunStatus>('done')
  const [streamLen, setStreamLen] = useState(() => SESSIONS[0].reply.length)
  const [savedLen, setSavedLen] = useState(() => SESSIONS[0].reply.length)
  const [checkpoints, setCheckpoints] = useState(4)
  const [flashSaved, setFlashSaved] = useState(false)

  const timerRef = useRef<number | null>(null)
  const sessionTabsRef = useRef<Array<HTMLButtonElement | null>>([])
  const streamLenRef = useRef(streamLen)
  const savedLenRef = useRef(savedLen)
  const lastFlushRef = useRef(0)

  const session = SESSIONS[sessionIdx]
  const totalLen = session.reply.length

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => stopTimer, [stopTimer])

  const startStream = useCallback(
    (fromLen: number, spec: SessionSpec) => {
      stopTimer()
      streamLenRef.current = fromLen
      savedLenRef.current = fromLen
      lastFlushRef.current = performance.now()
      setStreamLen(fromLen)
      setSavedLen(fromLen)
      if (fromLen === 0) setCheckpoints(0)
      setStatus('streaming')

      timerRef.current = window.setInterval(() => {
        const next = Math.min(spec.reply.length, streamLenRef.current + 3)
        streamLenRef.current = next
        setStreamLen(next)

        const now = performance.now()
        const finished = next >= spec.reply.length
        // 模拟节流增量写入 SQLite：每 ~320ms 或结束时落盘一次
        if (finished || now - lastFlushRef.current >= 320) {
          lastFlushRef.current = now
          savedLenRef.current = next
          setSavedLen(next)
          setCheckpoints((c) => c + 1)
          setFlashSaved(true)
          window.setTimeout(() => setFlashSaved(false), 260)
        }

        if (finished) {
          stopTimer()
          setStatus('done')
        }
      }, 45)
    },
    [stopTimer],
  )

  const switchSession = (idx: number) => {
    stopTimer()
    setSessionIdx(idx)
    startStream(0, SESSIONS[idx])
  }

  const handleSessionTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = (sessionIdx + 1) % SESSIONS.length
    else if (event.key === 'ArrowLeft') nextIndex = (sessionIdx - 1 + SESSIONS.length) % SESSIONS.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = SESSIONS.length - 1
    if (nextIndex === null) return

    event.preventDefault()
    switchSession(nextIndex)
    sessionTabsRef.current[nextIndex]?.focus()
  }

  const simulateCrash = () => {
    if (status !== 'streaming') return
    stopTimer()
    // 崩溃丢失尚未节流落盘的内存尾巴，回退到 SQLite 最后一次 checkpoint
    const persisted = savedLenRef.current
    streamLenRef.current = persisted
    setStreamLen(persisted)
    setStatus('crashed')
  }

  const resumeFromSqlite = () => {
    if (status !== 'crashed') return
    startStream(savedLenRef.current, session)
  }

  const visibleReply = session.reply.slice(0, streamLen)
  const progress = totalLen > 0 ? streamLen / totalLen : 1
  const shownDiffCount =
    status === 'done'
      ? session.diffLines.length
      : Math.max(1, Math.floor(progress * session.diffLines.length))

  return (
    <div className="frame demo demo--cc" aria-label="Claude Code GUI 流式持久化互动演示">
      <div className="demo__head">
        <div
          className="demo__tabs"
          role="tablist"
          aria-label="会话列表"
          onKeyDown={handleSessionTabKeyDown}
        >
          {SESSIONS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              id={`cc-session-tab-${s.id}`}
              role="tab"
              aria-controls="cc-session-panel"
              aria-selected={idx === sessionIdx}
              tabIndex={idx === sessionIdx ? 0 : -1}
              ref={(element) => { sessionTabsRef.current[idx] = element }}
              className={`demo__chip ${idx === sessionIdx ? 'demo__chip--active' : ''}`}
              onClick={() => switchSession(idx)}
            >
              {s.project}
            </button>
          ))}
        </div>

        <div className="demo__actions">
          <span className={`cc__sqlite ${flashSaved ? 'cc__sqlite--flush' : ''}`}>
            SQLite {savedLen}/{totalLen} 字  #{checkpoints}
          </span>
          {status === 'streaming' ? (
            <button type="button" className="demo__pill demo__pill--warn" onClick={simulateCrash}>
              模拟中途崩溃
            </button>
          ) : status === 'crashed' ? (
            <button
              type="button"
              className="demo__pill demo__pill--primary"
              onClick={resumeFromSqlite}
            >
              从 SQLite 恢复续写
            </button>
          ) : (
            <button
              type="button"
              className="demo__pill demo__pill--primary"
              onClick={() => startStream(0, session)}
            >
              发送流式任务
            </button>
          )}
        </div>
      </div>

      <div
        id="cc-session-panel"
        className="cc__split"
        role="tabpanel"
        aria-labelledby={`cc-session-tab-${session.id}`}
        tabIndex={0}
      >
        <div className="cc__chat">
          <p className="cc__msg cc__msg--user">{session.prompt}</p>
          <div className="cc__msg cc__msg--assistant" aria-live="polite">
            <span className="cc__role">Claude</span>
            <p className="cc__text">
              {visibleReply}
              {status === 'streaming' && <span className="cc__caret" aria-hidden="true" />}
            </p>
            {status === 'crashed' && (
              <p className="cc__crash">
                进程已中断，内存未落盘部分已丢弃；SQLite 保留到第 {savedLen} 字，可随时续写。
              </p>
            )}
          </div>
        </div>

        <div className="cc__diff" aria-label="代码改动预览">
          <p className="cc__diff-file">{session.diffFile}</p>
          <pre className="cc__diff-body">
            <code>
              {session.diffLines.slice(0, shownDiffCount).map((line, i) => (
                <span className={`cc__diff-line cc__diff-line--${line.kind}`} key={i}>
                  {line.text}
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>
        </div>
      </div>
    </div>
  )
}

export default ClaudeGuiDemo
