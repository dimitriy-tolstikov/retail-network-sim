import type { AutomationUnlockId } from '@/domain/automationUnlockCatalog'
import {
  H_GAP,
  PADDING,
  UPGRADE_NODE_HEIGHT,
  UPGRADE_NODES_PER_ROW,
  UPGRADE_NODE_WIDTH,
  UPGRADE_PORT_INSET,
  UPGRADE_SUB_ROW_GAP,
  UPGRADE_WIRE_CORRIDOR,
} from './constants'
import { PURCHASABLE_IDS, buildAdjacency, titleCompare } from './adjacency'
import { minimizeCrossings } from './ordering'
import type { UpgradeGraphEdge, UpgradeGraphLayout, UpgradeGraphNode } from './types'

function rowWidth(nodeCount: number): number {
  if (nodeCount <= 0) return 0
  return nodeCount * UPGRADE_NODE_WIDTH + (nodeCount - 1) * H_GAP
}

function chunkRow<T>(items: T[], size: number): T[][] {
  const rows: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size))
  }
  return rows
}

function portXs(count: number, cardX: number, cardWidth: number): number[] {
  if (count <= 0) return []
  if (count === 1) return [cardX + cardWidth / 2]
  const left = cardX + UPGRADE_PORT_INSET
  const right = cardX + cardWidth - UPGRADE_PORT_INSET
  const step = (right - left) / (count - 1)
  return Array.from({ length: count }, (_, index) => left + step * index)
}

export function layoutPurchasableUnlockGraph(): UpgradeGraphLayout {
  const { childrenOf, parentsOf, byLayer } = buildAdjacency()
  const layers = [...byLayer.keys()].sort((a, b) => a - b)
  const orders = minimizeCrossings(byLayer, parentsOf, childrenOf)
  const canvasRowWidth = rowWidth(UPGRADE_NODES_PER_ROW)

  const nodes: UpgradeGraphNode[] = []
  const nodeById = new Map<AutomationUnlockId, UpgradeGraphNode>()
  const wireBelowLayer: Record<number, number> = {}
  const corridorDividerYs: number[] = []
  const orderIndex = new Map<AutomationUnlockId, number>()

  const subRowStride = UPGRADE_NODE_HEIGHT + UPGRADE_SUB_ROW_GAP
  let cursorY = PADDING

  for (const layer of layers) {
    const ordered = orders.get(layer) ?? [...byLayer.get(layer)!]
    ordered.forEach((id, index) => orderIndex.set(id, index))

    const rows = chunkRow(ordered, UPGRADE_NODES_PER_ROW)
    rows.forEach((rowIds, subRow) => {
      const width = rowWidth(rowIds.length)
      const startX = PADDING + (canvasRowWidth - width) / 2
      const y = cursorY + subRow * subRowStride

      rowIds.forEach((id, index) => {
        const x = startX + index * (UPGRADE_NODE_WIDTH + H_GAP)
        const node: UpgradeGraphNode = {
          id,
          layer,
          subRow,
          x,
          y,
          width: UPGRADE_NODE_WIDTH,
          height: UPGRADE_NODE_HEIGHT,
        }
        nodes.push(node)
        nodeById.set(id, node)
      })
    })

    const rowCount = rows.length
    const blockHeight = rowCount > 0 ? rowCount * subRowStride - UPGRADE_SUB_ROW_GAP : 0
    const blockBottom = cursorY + blockHeight
    wireBelowLayer[layer] = blockBottom + UPGRADE_WIRE_CORRIDOR / 2
    corridorDividerYs.push(blockBottom + UPGRADE_WIRE_CORRIDOR)
    cursorY = blockBottom + UPGRADE_WIRE_CORRIDOR
  }

  // Assign distinct exit / entry ports (Sugiyama port constraints).
  const outgoing = new Map<AutomationUnlockId, AutomationUnlockId[]>()
  const incoming = new Map<AutomationUnlockId, AutomationUnlockId[]>()
  for (const id of PURCHASABLE_IDS) {
    outgoing.set(id, [])
    incoming.set(id, [])
  }
  for (const id of PURCHASABLE_IDS) {
    for (const parentId of parentsOf.get(id) ?? []) {
      outgoing.get(parentId)!.push(id)
      incoming.get(id)!.push(parentId)
    }
  }
  for (const [parentId, childIds] of outgoing) {
    childIds.sort(
      (a, b) => (orderIndex.get(a) ?? 0) - (orderIndex.get(b) ?? 0) || titleCompare(a, b),
    )
    outgoing.set(parentId, childIds)
  }
  for (const [childId, parentIds] of incoming) {
    parentIds.sort(
      (a, b) => (orderIndex.get(a) ?? 0) - (orderIndex.get(b) ?? 0) || titleCompare(a, b),
    )
    incoming.set(childId, parentIds)
  }

  const exitPortX = new Map<string, number>()
  const entryPortX = new Map<string, number>()

  for (const [parentId, childIds] of outgoing) {
    const parent = nodeById.get(parentId)
    if (!parent) continue
    const xs = portXs(childIds.length, parent.x, parent.width)
    childIds.forEach((childId, index) => {
      exitPortX.set(`${parentId}->${childId}`, xs[index]!)
    })
  }
  for (const [childId, parentIds] of incoming) {
    const child = nodeById.get(childId)
    if (!child) continue
    const xs = portXs(parentIds.length, child.x, child.width)
    parentIds.forEach((parentId, index) => {
      entryPortX.set(`${parentId}->${childId}`, xs[index]!)
    })
  }

  const edges: UpgradeGraphEdge[] = []
  for (const id of PURCHASABLE_IDS) {
    const child = nodeById.get(id)
    if (!child) continue
    for (const parentId of parentsOf.get(id) ?? []) {
      const parent = nodeById.get(parentId)
      if (!parent) continue
      const key = `${parentId}->${id}`
      const exitX = exitPortX.get(key) ?? parent.x + parent.width / 2
      const entryX = entryPortX.get(key) ?? child.x + child.width / 2
      edges.push({
        from: parentId,
        to: id,
        fromLayer: parent.layer,
        toLayer: child.layer,
        fromX: exitX,
        fromY: parent.y + parent.height,
        toX: entryX,
        toY: child.y,
        exitX,
        entryX,
      })
    }
  }

  // Stable draw / route order: left-to-right by exit, then by target.
  edges.sort((a, b) => a.exitX - b.exitX || a.entryX - b.entryX || titleCompare(a.to, b.to))

  const graphWidth = PADDING * 2 + canvasRowWidth
  const graphHeight = cursorY

  return {
    nodes,
    edges,
    width: graphWidth,
    height: graphHeight,
    layerCount: layers.length,
    wireBelowLayer,
    corridorDividerYs,
  }
}
