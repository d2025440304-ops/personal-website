/**
 * 「学习」开场知识图谱的版面计算（纯函数，不碰 DOM / Canvas）
 *
 * 拆成单独模块有两个原因：
 *   1. 组件文件只导出组件，Fast Refresh 才不会因为混着导出函数而整体失效；
 *   2. 这张图在模块加载期就构建，锚点数量必须跟着数据走——主线是随时会加的内容，
 *      越界取值会直接抛错，React 还没来得及挂载整站就白屏了，所以值得单独测。
 */

import type { StudyGateCluster } from '../data/study'

type GraphNode = {
  cluster: number
  label: string
  isCore: boolean
  /** 归一化世界位置 (-1..1) */
  nx: number
  ny: number
  order: number
}

type GraphEdge = {
  from: number
  to: number
  cluster: number
  cross?: boolean
}

/** 簇数 ≤ 4 时用的手工锚点：保留原本「四角错落」的构图 */
const CORE_ANCHORS: [number, number][] = [
  [-0.46, -0.34],
  [0.44, -0.36],
  [-0.42, 0.32],
  [0.46, 0.3],
]

/** 簇更多时沿这个半径铺一圈（归一化坐标，与画布 scaleX/scaleY 对应） */
const CORE_RING = { x: 0.44, y: 0.32 }

/**
 * 每簇一个锚点。锚点数量必须跟着数据走：
 * 主线是可以随时加的内容，而这张图在模块加载期就构建，
 * 越界取值会直接抛错把整站变成白屏，所以这里不允许出现 undefined。
 */
function coreAnchors(count: number): [number, number][] {
  if (count <= CORE_ANCHORS.length) return CORE_ANCHORS.slice(0, count)
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2
    return [Math.cos(angle) * CORE_RING.x, Math.sin(angle) * CORE_RING.y]
  })
}

export function buildGraph(clusters: readonly StudyGateCluster[]): {
  nodes: GraphNode[]
  edges: GraphEdge[]
} {
  const nodes: GraphNode[] = []
  const edges: GraphEdge[] = []
  const cores = coreAnchors(clusters.length)

  let order = 0
  clusters.forEach((cluster, ci) => {
    const [cx, cy] = cores[ci]
    const coreIdx = nodes.length
    nodes.push({
      cluster: ci,
      label: cluster.label,
      isCore: true,
      nx: cx,
      ny: cy,
      order: order++,
    })

    const count = cluster.nodes.length
    cluster.nodes.forEach((label, ni) => {
      const angle = (ni / count) * Math.PI * 2 + ci * 0.55
      const radX = 0.22 + (ni % 2) * 0.06
      const radY = 0.22 + ((ni + 1) % 2) * 0.05
      const nodeIdx = nodes.length
      nodes.push({
        cluster: ci,
        label,
        isCore: false,
        nx: cx + Math.cos(angle) * radX,
        ny: cy + Math.sin(angle) * radY,
        order: order++,
      })
      edges.push({ from: coreIdx, to: nodeIdx, cluster: ci })
    })
  })

  // 核心簇之间的跨层因果连线
  const coreIndices = nodes
    .map((n, i) => (n.isCore ? i : -1))
    .filter((i) => i >= 0)
  for (let i = 0; i < coreIndices.length; i++) {
    for (let j = i + 1; j < coreIndices.length; j++) {
      edges.push({
        from: coreIndices[i],
        to: coreIndices[j],
        cluster: i,
        cross: true,
      })
    }
  }

  return { nodes, edges }
}
