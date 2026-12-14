import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

/** 用户手动选择的主题存这里；没存过就跟随系统 */
export const THEME_STORAGE_KEY = 'dai.theme'
/** 浏览器地址栏 / 状态栏底色，与两套色板的 --bg 一致 */
export const THEME_COLOR: Record<Theme, string> = { light: '#f3f4f5', dark: '#070708' }

/** 读取当前生效的主题：以 <html data-theme> 为准，首帧由 index.html 的内联脚本写入 */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

/** 读取用户手动保存的主题；隐私模式下 localStorage 可能抛错，按「没选过」处理 */
function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

/** 把主题写到 <html data-theme> 与 theme-color；persist 为真时记住用户的选择 */
export function applyTheme(theme: Theme, persist: boolean) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
  if (!persist) return
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // 存不下就只对本次浏览生效
  }
}

/**
 * 主题状态 hook：返回当前主题与切换函数。
 * 用户没手动选过时跟随系统外观变化（如 macOS「自动」在日落后切到深色）；一旦手动切换就以用户为准。
 */
export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(currentTheme)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: light)')
    const onChange = (e: MediaQueryListEvent) => {
      if (storedTheme()) return
      const next: Theme = e.matches ? 'light' : 'dark'
      applyTheme(next, false)
      setTheme(next)
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const toggle = useCallback(() => {
    const next: Theme = currentTheme() === 'light' ? 'dark' : 'light'
    applyTheme(next, true)
    setTheme(next)
  }, [])

  return [theme, toggle]
}
