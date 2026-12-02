/**
 * 复制文本到剪贴板，返回「这次是否真的写进去了」。
 *
 * 为什么不用 `navigator.clipboard?.writeText()` 就算完：
 *   - 它不是安全上下文（https / localhost）时整个 clipboard 是 undefined，
 *     可选链会让调用静默成功，界面就会显示"已复制"但其实什么也没发生；
 *   - 权限被拒时 Promise 会 reject，同样需要兜底。
 * 所以先试 Clipboard API，失败再退回选中 + execCommand 的老路，最后如实返回结果。
 */

/** 老浏览器 / 非安全上下文的兜底：临时 textarea + execCommand('copy') */
function legacyCopy(text: string): boolean {
  const el = document.createElement('textarea')
  el.value = text
  el.setAttribute('readonly', '')
  el.style.position = 'fixed'
  el.style.opacity = '0'
  document.body.appendChild(el)
  el.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.body.removeChild(el)
  return ok
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // 权限被拒或非安全上下文：落到降级路径
  }
  return legacyCopy(text)
}
