import { buildUpgradeEdgePaths } from './edgeRouting'
import type { UpgradeGraphEdge, UpgradeGraphLayout, UpgradeGraphNode } from './types'

/** @deprecated Prefer buildUpgradeEdgePaths for full PCB-style separation. */
export function edgePathD(
  edge: UpgradeGraphEdge,
  wireBelowLayer: Readonly<Record<number, number>>,
  nodes: UpgradeGraphNode[],
  graphWidth: number = 800,
): string {
  const layout: UpgradeGraphLayout = {
    nodes,
    edges: [edge],
    width: graphWidth,
    height: Math.max(...nodes.map((node) => node.y + node.height), edge.toY) + 40,
    layerCount: Math.max(edge.fromLayer, edge.toLayer) + 1,
    wireBelowLayer,
    corridorDividerYs: [],
  }
  return buildUpgradeEdgePaths(layout)[0] ?? ''
}
