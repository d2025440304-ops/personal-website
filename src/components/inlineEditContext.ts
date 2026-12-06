import { createContext, useContext } from 'react'
import type { ContentRecord } from '../admin/contentFormState'
import type { ChannelId } from '../data/channels'

export type InlineTarget =
  | { kind: 'singleton'; channel: ChannelId; type: string }
  | { kind: 'slug'; channel: ChannelId; type: string; slug: string }
  | { kind: 'index'; channel: ChannelId; type: string; index: number }

export type InlineEditContextValue = {
  /** 更新指定内容条目的任意 JSON 字段（立即反映在画布与未发布草稿统计中） */
  updateTarget: (target: InlineTarget, updater: (current: ContentRecord) => ContentRecord) => void
  /** 直接把本地图片上传并写入对应内容项的图片字段 */
  uploadImageToTarget: (target: InlineTarget, file: File, imageField?: string) => Promise<void>
  /** 清空或恢复默认图片字段 */
  clearImageTarget: (target: InlineTarget, imageField?: string) => void
  /** 就地创建一条新内容（点击板块内「+ 新增」按钮时调用） */
  createInlineItem: (channel: ChannelId, type: string, preset?: ContentRecord) => Promise<void>
  /** 打开右侧详情抽屉以便修改标签列表、删除、下架、查看版本或从媒体库挑图 */
  openInspector: (target: InlineTarget) => void
  /** 报错提示回调（如选择非图片文件） */
  notifyError: (message: string) => void
  /** 当前正在上传中的 target 标识 */
  uploadingKey: string | null
}

export const InlineEditContext = createContext<InlineEditContextValue | null>(null)

export function useInlineEdit() {
  return useContext(InlineEditContext)
}

export function targetKey(target: InlineTarget): string {
  if (target.kind === 'singleton') return `${target.channel}/${target.type}`
  if (target.kind === 'slug') return `${target.channel}/${target.type}:${target.slug}`
  return `${target.channel}/${target.type}#${target.index}`
}

export function patchHeroLines(cur: ContentRecord, val: string): ContentRecord {
  return { ...cur, lines: val.split('\n') }
}

export function patchField(key: string) {
  return (cur: ContentRecord, val: string): ContentRecord => ({ ...cur, [key]: val })
}

export function patchNestedField(parentKey: string, childKey: string) {
  return (cur: ContentRecord, val: string): ContentRecord => {
    const prev = cur[parentKey]
    const obj = prev && typeof prev === 'object' && !Array.isArray(prev) ? prev : {}
    return { ...cur, [parentKey]: { ...obj, [childKey]: val } }
  }
}

export function patchStringArrayAt(listKey: string, index: number) {
  return (cur: ContentRecord, val: string): ContentRecord => {
    const raw = cur[listKey]
    const list = Array.isArray(raw) ? [...raw] : []
    list[index] = val
    return { ...cur, [listKey]: list }
  }
}

export function patchObjectArrayAt(listKey: string, index: number, childKey: string) {
  return (cur: ContentRecord, val: string): ContentRecord => {
    const raw = cur[listKey]
    const list = Array.isArray(raw) ? [...raw] : []
    const item = list[index]
    if (item && typeof item === 'object') {
      list[index] = { ...(item as ContentRecord), [childKey]: val }
    }
    return { ...cur, [listKey]: list }
  }
}

export function patchChannelMetaField(channelId: ChannelId, childKey: string) {
  return (cur: ContentRecord, val: string): ContentRecord => {
    const metas = Array.isArray(cur.channelMetas) ? [...cur.channelMetas] : []
    const idx = metas.findIndex((m) => m && typeof m === 'object' && (m as ContentRecord).id === channelId)
    if (idx >= 0) {
      metas[idx] = { ...(metas[idx] as ContentRecord), [childKey]: val }
    }
    return { ...cur, channelMetas: metas }
  }
}
