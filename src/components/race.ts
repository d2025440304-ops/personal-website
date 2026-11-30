/**
 * 开场"四路竞速"的剧本与状态计算（纯数据 + 纯函数，不碰 DOM）
 * Gate（文字层）和 RaceCanvas（画面层）共用这一份，保证两边看到的比赛完全一致。
 *
 * 端点名、60 秒冷却、"胜者返回后其余请求被取消"取自 QuickTranslate 的 RaceProvider.swift；
 * 各条赛道的耗时是为观感写定的，不是真实网络请求。
 */

export type Lane = {
  name: string
  /** 走完整条赛道需要的毫秒数（决定速度） */
  duration: number
  /** 在第几毫秒失败；不写表示不会失败 */
  failAt?: number
}

export const LANES: Lane[] = [
  { name: 'ldfy', duration: 900 },
  { name: 'google', duration: 1300, failAt: 380 },
  { name: 'google-mobile', duration: 1200, failAt: 560 },
  { name: 'mymemory', duration: 1500 },
]

/** 胜者是 LANES[0]，它到达终点的时刻就是比赛结束的时刻 */
export const WIN_AT = LANES[0].duration

/** 比赛结束后再停一会儿，让撞线的闪光和"取消"状态被看到 */
export const RACE_END = WIN_AT + 420

export type LaneStatus = 'running' | 'failed' | 'won' | 'cancelled'

export type LaneState = {
  /** 进度 0..1 */
  p: number
  status: LaneStatus
  label: string
}

/** 给定比赛时钟 t（毫秒），算出第 index 条赛道此刻的进度、状态和右侧显示的文字 */
export function laneAt(lane: Lane, index: number, t: number): LaneState {
  if (lane.failAt !== undefined && t >= lane.failAt) {
    return { p: lane.failAt / lane.duration, status: 'failed', label: 'failed, cooldown 60s' }
  }
  if (t >= WIN_AT) {
    return index === 0
      ? { p: 1, status: 'won', label: `200 OK, ${WIN_AT} ms` }
      : { p: WIN_AT / lane.duration, status: 'cancelled', label: 'cancelled' }
  }
  return { p: t / lane.duration, status: 'running', label: `${Math.round(t)} ms` }
}
