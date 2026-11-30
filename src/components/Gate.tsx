import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import './Gate.css'

/**
 * 登录门（仪式感）
 * 访客看到的第一个画面：一台终端。输入任意账号密码即可进入，
 * 它不是安全门禁——纯前端，只记录"这次访问已入场"，刷新后需重新入场。
 *
 * 动效：每行输出逐行淡入；一次性跑完，不循环、不闪烁。
 */

type Line = {
  /** 提示符行（可输入）还是输出行 */
  kind: 'echo' | 'out' | 'ok'
  text: string
}

// 入场脚本：固定的假输出，按行推进
const BOOT: { delay: number; kind: Line['kind']; text: string }[] = [
  { delay: 120, kind: 'out', text: 'Last login: on ttys001' },
  { delay: 420, kind: 'out', text: 'dai@dbexy:~$ ./welcome --guest' },
  { delay: 780, kind: 'out', text: '会话已建立 · 访客模式' },
]

function Gate({ onEnter }: { onEnter: () => void }) {
  const [lines, setLines] = useState<Line[]>([])
  const [stage, setStage] = useState<'user' | 'pass' | 'granted'>('user')
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  // 开场逐行淡入；组件卸载时清掉定时器
  useEffect(() => {
    const timers = BOOT.map((l) =>
      window.setTimeout(() => {
        setLines((prev) => [...prev, { kind: l.kind, text: l.text }])
      }, l.delay),
    )
    return () => timers.forEach(window.clearTimeout)
  }, [])

  // 舞台切换后把焦点交还输入框（移动端不主动弹键盘，靠 autoFocus 的桌面行为）
  useEffect(() => {
    inputRef.current?.focus()
  }, [stage])

  const submit = () => {
    if (stage === 'user') {
      setLines((prev) => [
        ...prev,
        { kind: 'echo', text: `login: ${value || 'guest'}` },
        { kind: 'out', text: 'Password:' },
      ])
      setValue('')
      setStage('pass')
      return
    }
    if (stage === 'pass') {
      // 任意密码都放行：这是仪式，不是门禁
      setLines((prev) => [
        ...prev,
        { kind: 'echo', text: 'password: ••••••••' },
        { kind: 'ok', text: '认证通过 · 正在载入…' },
      ])
      setValue('')
      setStage('granted')
      window.setTimeout(onEnter, 900)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') submit()
  }

  return (
    <div className="gate">
      <div className="gate__terminal" role="group" aria-label="登录终端">
        <div className="gate__bar">
          <span className="gate__dot gate__dot--r" />
          <span className="gate__dot gate__dot--y" />
          <span className="gate__dot gate__dot--g" />
          <span className="gate__title">dai@dbexy ~ — ssh</span>
        </div>

        <div className="gate__body">
          {lines.map((l, i) => (
            <p key={i} className={`gate__line gate__line--${l.kind}`}>
              {l.text}
            </p>
          ))}

          {stage !== 'granted' && (
            <label className="gate__prompt">
              <span className="gate__user">{stage === 'user' ? 'login' : 'password'}:</span>
              <span className="gate__caret" aria-hidden="true">▊</span>
              <input
                ref={inputRef}
                className="gate__input"
                type={stage === 'user' ? 'text' : 'password'}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={onKeyDown}
                autoComplete="off"
                spellCheck={false}
                aria-label={stage === 'user' ? '用户名' : '密码'}
              />
            </label>
          )}
        </div>
      </div>

      <p className="gate__hint">任意账号密码即可进入 · 按 Enter</p>
    </div>
  )
}

export default Gate
