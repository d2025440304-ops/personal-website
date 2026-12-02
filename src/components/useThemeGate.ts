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
  const enterRef = useRef<HTMLButtonElement>(null)
  const doneTimer = useRef<number | null>(null)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => setReady(true), reduced ? 0 : readyMs)
    return () => window.clearTimeout(timer)
  }, [readyMs])

  useEffect(() => {
    if (ready) enterRef.current?.focus()
  }, [ready])

  const triggerLift = useCallback(() => {
    setLifting((current) => {
      if (current) return current
      onLift()
      doneTimer.current = window.setTimeout(onDone, 1100)
      return true
    })
  }, [onDone, onLift])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !ready) return
      const target = e.target as HTMLElement | null
      if (target?.tagName === 'BUTTON' && target.textContent?.includes('切换入口')) return
      e.preventDefault()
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
