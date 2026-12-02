import { describe, expect, it } from 'vitest'
import { buildGraph } from './components/study-graph'
import { STUDY_GATE_GRAPH, type StudyGateCluster } from './data/study'

/**
 * 「学习」开场知识图谱的版面计算。
 *
 * 这张图在模块加载期构建，锚点数量写死在旧版实现里：
 * 主线是随时可以加的数据，一旦簇数超过 4 就会拿到 undefined 直接抛错，
 * 整个站点在 React 挂载之前就白屏了。所以这里把「任意簇数都不崩」当契约来测。
 */

const cluster = (id: string, nodes: string[]): StudyGateCluster => ({
  id,
  label: id,
  sub: id,
  nodes,
})

describe('buildGraph：当前主线数据', () => {
  const graph = buildGraph(STUDY_GATE_GRAPH)

  it('每簇一个核心节点，子概念数量与数据一致', () => {
    const cores = graph.nodes.filter((n) => n.isCore)
    expect(cores).toHaveLength(STUDY_GATE_GRAPH.length)

    const childCount = STUDY_GATE_GRAPH.reduce((sum, c) => sum + c.nodes.length, 0)
    expect(graph.nodes).toHaveLength(STUDY_GATE_GRAPH.length + childCount)
    expect(graph.nodes.filter((n) => !n.isCore)).toHaveLength(childCount)
  })

  it('每个子概念连一条实线，核心之间两两相连（C(4,2) = 6 条跨层边）', () => {
    const solid = graph.edges.filter((e) => !e.cross)
    const cross = graph.edges.filter((e) => e.cross)
    const childCount = STUDY_GATE_GRAPH.reduce((sum, c) => sum + c.nodes.length, 0)

    expect(solid).toHaveLength(childCount)
    expect(cross).toHaveLength((STUDY_GATE_GRAPH.length * (STUDY_GATE_GRAPH.length - 1)) / 2)
    // 边两端的下标必须都在节点范围内
    for (const e of graph.edges) {
      expect(graph.nodes[e.from]).toBeDefined()
      expect(graph.nodes[e.to]).toBeDefined()
    }
  })

  it('所有坐标都在归一化世界范围内，没有 NaN', () => {
    for (const n of graph.nodes) {
      expect(Number.isFinite(n.nx)).toBe(true)
      expect(Number.isFinite(n.ny)).toBe(true)
      expect(Math.abs(n.nx)).toBeLessThanOrEqual(1)
      expect(Math.abs(n.ny)).toBeLessThanOrEqual(1)
    }
  })
})

describe('buildGraph：簇数变化时不崩', () => {
  it('5 簇（加一条主线）也能算出完整版面，跨层边变成 10 条', () => {
    const five = [...STUDY_GATE_GRAPH, cluster('extra', ['新概念 A', '新概念 B'])]
    const graph = buildGraph(five)

    expect(graph.nodes.filter((n) => n.isCore)).toHaveLength(5)
    expect(graph.edges.filter((e) => e.cross)).toHaveLength(10)
    for (const n of graph.nodes) {
      expect(Number.isFinite(n.nx)).toBe(true)
      expect(Number.isFinite(n.ny)).toBe(true)
    }
  })

  it('五簇时核心锚点互不重合（沿环均匀铺开）', () => {
    const five = [...STUDY_GATE_GRAPH, cluster('extra', ['x'])]
    const cores = buildGraph(five).nodes.filter((n) => n.isCore)
    const keys = new Set(cores.map((n) => `${n.nx.toFixed(4)},${n.ny.toFixed(4)}`))
    expect(keys.size).toBe(cores.length)
  })

  it('1 簇、0 簇都不抛错', () => {
    const one = buildGraph([cluster('only', ['a', 'b', 'c'])])
    expect(one.nodes.filter((n) => n.isCore)).toHaveLength(1)
    expect(one.edges.filter((e) => e.cross)).toHaveLength(0)

    expect(buildGraph([])).toEqual({ nodes: [], edges: [] })
  })

  it('簇里没有子概念时也不会产生空边', () => {
    const graph = buildGraph([cluster('empty', [])])
    expect(graph.nodes).toHaveLength(1)
    expect(graph.edges).toHaveLength(0)
  })
})
