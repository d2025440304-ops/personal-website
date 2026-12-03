import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * S7 对比度令牌的回归守卫。
 *
 * 审计发现旧配色有大量「把纸白按百分比压暗」的文字色（例如 45% 只有 4.01:1），
 * 这类值散落在各组件里、改一处不报错，只有真机或 axe 才能发现。
 * 这里把三条约定钉住：
 *   1. 三个文字令牌对纯黑都 ≥ 4.5:1（WCAG AA 正文）
 *   2. --line-control / --gate-line-control 对纯黑 ≥ 3:1（WCAG 1.4.11 控件边界）
 *   3. 没有任何组件再用低透明度的墨色当文字色
 */

type RGB = [number, number, number]

const BG: RGB = [7, 7, 8] // --bg
const INK: RGB = [240, 239, 234] // --text
const GATE_INK: RGB = [233, 236, 241] // Gate 幕布上的墨色

const root = process.cwd()
const read = (p: string) => readFileSync(join(root, p), 'utf8')

function luminance([r, g, b]: RGB): number {
  const channel = (c: number) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

function contrast(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** 把带透明度的墨色按 alpha 压在底色上，得到实际看到的颜色 */
function overInk(alpha: number, ink: RGB = INK, bg: RGB = BG): RGB {
  return ink.map((c, i) => Math.round(c * alpha + bg[i] * (1 - alpha))) as RGB
}

/** 取 `--name: <value>;` 的值文本 */
function token(css: string, name: string): string {
  const hit = css.match(new RegExp(`${name}\\s*:\\s*([^;]+);`))
  if (!hit) throw new Error(`找不到令牌 ${name}`)
  return hit[1].trim()
}

/** 把 #rrggbb 或 rgb(r g b / n%) 解析成 [RGB, alpha] */
function parseColor(value: string): [RGB, number] {
  const hex = value.match(/^#([0-9a-f]{6})$/i)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return [[(n >> 16) & 255, (n >> 8) & 255, n & 255], 1]
  }
  const rgb = value.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*(?:\/\s*([\d.]+)%)?\s*\)$/i)
  if (rgb) {
    return [
      [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])],
      rgb[4] === undefined ? 1 : Number(rgb[4]) / 100,
    ]
  }
  throw new Error(`无法解析颜色 ${value}`)
}

/** 令牌对纯黑的实际对比度（带 alpha 的先压到 --bg 上） */
function tokenContrast(css: string, name: string): number {
  const [rgb, alpha] = parseColor(token(css, name))
  return contrast(alpha === 1 ? rgb : overInk(alpha, rgb), BG)
}

const globalCss = read('src/index.css')

describe('S7：对比度令牌', () => {
  it('三个文字令牌对纯黑都满足 AA 正文 4.5:1', () => {
    for (const name of ['--text', '--text-soft', '--text-faint']) {
      expect(tokenContrast(globalCss, name), name).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('--line-control 满足控件边界 3:1；装饰用的 --line 不承担这个要求', () => {
    expect(tokenContrast(globalCss, '--line-control')).toBeGreaterThanOrEqual(3)
    // 装饰线保持克制：它只画版面对齐，不表示控件轮廓
    expect(tokenContrast(globalCss, '--line')).toBeLessThan(3)
  })

  it('Gate 幕布的两个令牌同样达标', () => {
    const gateCss = read('src/components/Gate.css')
    expect(tokenContrast(gateCss, '--gate-soft')).toBeGreaterThanOrEqual(4.5)
    expect(tokenContrast(gateCss, '--gate-line-control')).toBeGreaterThanOrEqual(3)
  })
})

describe('S7：不留低透明度文字色', () => {
  /** 递归收集 src 下的 CSS */
  function cssFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) return cssFiles(full)
      return entry.name.endsWith('.css') ? [full] : []
    })
  }

  it('所有 color 声明里的墨色都 ≥ 4.5:1（border-color 等不算）', () => {
    const offenders: string[] = []
    for (const file of cssFiles(join(root, 'src'))) {
      const css = readFileSync(file, 'utf8')
      // 只认属性名恰好是 color 的声明：border-color / background-color 不参与
      for (const hit of css.matchAll(/(?<![-\w])color:\s*rgb\(([^)]+)\)/g)) {
        const parts = hit[1].split('/')
        const rgb = parts[0].trim().split(/\s+/).map(Number) as RGB
        const isInk =
          (rgb[0] === INK[0] && rgb[1] === INK[1] && rgb[2] === INK[2]) ||
          (rgb[0] === GATE_INK[0] && rgb[1] === GATE_INK[1] && rgb[2] === GATE_INK[2])
        if (!isInk) continue
        const alpha = parts[1] ? Number(parts[1].trim().replace('%', '')) / 100 : 1
        const ratio = contrast(alpha === 1 ? rgb : overInk(alpha, rgb), BG)
        if (ratio < 4.5) {
          const line = css.slice(0, hit.index).split('\n').length
          offenders.push(`${relative(root, file)}:${line} ${ratio.toFixed(2)}:1`)
        }
      }
    }
    expect(offenders).toEqual([])
  })
})
