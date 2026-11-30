import { useEffect, useRef, useState, type FormEvent } from 'react'
import './Gate.css'

/**
 * 登录门（仪式感）
 * 访客看到的第一个画面：问一个名字，回车进门。
 * 它不是安全门禁——纯前端，任何输入（包括留空）都放行，旁边随时可以跳过。
 *
 * 配色是主页的反转：墨底纸字。动效只有两处：进场淡入一次，离场淡出一次。
 */

// 离场淡出的时长，和 Gate.css 里 .gate--leaving 的过渡保持一致
const LEAVE_MS = 700

function Gate({ onEnter }: { onEnter: () => void }) {
  const [name, setName] = useState('')
  // 进门后显示的称呼；为 null 表示还没提交
  const [greeting, setGreeting] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  /** 记下称呼并开始离场，淡出结束后通知父组件切到主页 */
  const leave = (who: string) => {
    if (greeting !== null) return
    setGreeting(who.trim() || '访客')
    window.setTimeout(onEnter, LEAVE_MS)
  }

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    leave(name)
  }

  return (
    <div className={`gate ${greeting !== null ? 'gate--leaving' : ''}`}>
      <div className="gate__inner">
        <p className="gate__cmd" aria-hidden="true">
          ssh guest@dbexy.me
        </p>

        <h1 className="gate__title" aria-live="polite">
          {greeting === null ? '留个名字再进门。' : `欢迎，${greeting}。`}
        </h1>

        <p className="gate__note">这是一个入场仪式，不是门禁。随便写个名字，留空就以访客身份进入。</p>

        <form className="gate__form" onSubmit={onSubmit}>
          <label className="gate__label" htmlFor="gate-name">
            你的名字
          </label>
          <div className="gate__row">
            <input
              ref={inputRef}
              id="gate-name"
              className="gate__input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="访客"
              autoComplete="off"
              spellCheck={false}
              maxLength={24}
            />
            <button className="btn gate__enter" type="submit">
              进入
            </button>
          </div>
        </form>

        <button className="gate__skip" type="button" onClick={() => leave('')}>
          跳过，直接看主页
        </button>
      </div>
    </div>
  )
}

export default Gate
