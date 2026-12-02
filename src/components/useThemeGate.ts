import { useCallback, useEffect, useRef, useState } from 'react'

type GateHandlers = {
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

/** 三个主题开场共享的 ready/lift/键盘契约；视觉由各组件用摄影与 CSS 完成 */
export function useThemeGate({ onLift, onDone, onBackToPortal }: GateHandlers, readyMs: number) {
  const [ready, setReady] = useState(false)
  const [lifting, setLifting] = useState(false)
  const liftingRef = useRef(false)
  const reducedMotionRef = useRef(false)
  const enterRef = useRef<HTMLButtonElement>(null)
  const doneTimer = useRef<number | null>(null)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    reducedMotionRef.current = reduced
    const timer = window.setTimeout(() => setReady(true), reduced ? 0 : readyMs)
    return () => window.clearTimeout(timer)
  }, [readyMs])

  useEffect(() => {
    if (ready) enterRef.current?.focus()
  }, [ready])

  const triggerLift = useCallback(() => {
    // 用 ref 做同步幂等保护：Enter keydown、按钮 click 与 StrictMode 重复调用都不会触发两次离场
    if (liftingRef.current) return
    liftingRef.current = true
    setLifting(true)
    onLift()
    doneTimer.current = window.setTimeout(onDone, reducedMotionRef.current ? 0 : 1100)
  }, [onDone, onLift])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !ready) return
      const target = e.target as HTMLElement | null
      if (target?.tagName === 'BUTTON') {
        // chip 的 Enter 应该只切帧/切簇；「切换入口」保持原行为。其余按钮阻止默认 click，避免双触发。
        if (target.textContent?.includes('切换入口') || target.classList.contains('tgate__chip')) return
        e.preventDefault()
      }
      triggerLift()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, triggerLift])

  useEffect(() => () => {
    if (doneTimer.current !== null) window.clearTimeout(doneTimer.current)
  }, [])

  return { ready, lifting, enterRef, triggerLift, onBackToPortal }
}
