/** 媒体写入规则：只改结构化 JSON，不直接保存；是否进入草稿仍由用户点击「保存草稿」决定。 */

export type MediaBindingAsset = {
  publicUrl: string
  width: number
  height: number
}

export type HeroImageTarget = 'bgImage' | 'avatarImage' | 'dovesImage' | 'image' | 'shot'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function cloneRecord(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) throw new Error('当前内容 JSON 不是对象，无法写入图片')
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>
}

export function canBindMediaToType(type: string) {
  return type === 'life_moment' || type === 'tech_project' || type === 'hero'
}

/** 把媒体资产写入对应内容类型的图片字段；返回新的 JSON 对象，不修改原对象。 */
export function bindMediaToContent(
  type: string,
  data: unknown,
  asset: MediaBindingAsset,
  targetField: HeroImageTarget = 'bgImage',
): Record<string, unknown> {
  const next = cloneRecord(data)
  if (type === 'life_moment') {
    next.image = asset.publicUrl
    return next
  }
  if (type === 'hero') {
    const heroField = targetField === 'avatarImage' || targetField === 'dovesImage' ? targetField : 'bgImage'
    next[heroField] = asset.publicUrl
    return next
  }
  if (type === 'tech_project') {
    const existingShot = isRecord(next.shot) ? next.shot : {}
    const fallbackAlt = typeof next.name === 'string' && next.name.trim() ? `${next.name} 的项目截图` : '项目截图'
    next.shot = {
      ...existingShot,
      src: asset.publicUrl,
      alt: typeof existingShot.alt === 'string' && existingShot.alt.trim() ? existingShot.alt : fallbackAlt,
      width: asset.width,
      height: asset.height,
    }
    return next
  }
  throw new Error('当前内容类型没有受支持的图片字段')
}
