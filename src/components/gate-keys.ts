/** 全局门扉键盘交互的共用判定。 */

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'NumLock', 'ScrollLock', 'Fn'])

/** 判断键盘事件是否来自输入框、文本域、下拉框或可编辑区域。 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (target.closest('input, textarea, select') !== null) return true
  if (target instanceof HTMLElement && target.isContentEditable) return true
  const host = target.closest('[contenteditable]')
  return host instanceof HTMLElement && host.getAttribute('contenteditable') !== 'false'
}

/** 判断是否为 Escape 键（兼容旧键名 Esc）。 */
export function isEscapeKey(e: KeyboardEvent): boolean {
  return e.key === 'Escape' || e.key === 'Esc'
}

/**
 * 判断全局快捷键是否应忽略这次按键：
 * Tab 要保留焦点移动，修饰键与组合键要保留浏览器/系统语义，可编辑控件保留本地输入语义。
 */
export function shouldIgnoreGlobalKey(e: KeyboardEvent): boolean {
  return (
    e.key === 'Tab' ||
    MODIFIER_KEYS.has(e.key) ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.shiftKey ||
    isEditableTarget(e.target)
  )
}
