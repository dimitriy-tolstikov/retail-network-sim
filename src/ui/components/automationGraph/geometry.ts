import type { AutomationUnlockId } from '@/domain/automationUnlockCatalog'
import { H_GAP, PADDING, UPGRADE_NODE_WIDTH, UPGRADE_WIRE_PITCH } from './constants'
import type { UpgradeGraphNode } from './types'

export function verticalSegmentCrossesNode(
  x: number,
  y1: number,
  y2: number,
  nodes: UpgradeGraphNode[],
  ignoreIds: ReadonlySet<AutomationUnlockId>,
): boolean {
  const yMin = Math.min(y1, y2)
  const yMax = Math.max(y1, y2)
  const tol = 1

  return nodes.some((node) => {
    if (ignoreIds.has(node.id)) return false
    if (x <= node.x + tol || x >= node.x + node.width - tol) return false
    return yMax > node.y + tol && yMin < node.y + node.height - tol
  })
}

export function horizontalSegmentCrossesNode(
  y: number,
  x1: number,
  x2: number,
  nodes: UpgradeGraphNode[],
  ignoreIds: ReadonlySet<AutomationUnlockId>,
): boolean {
  const xMin = Math.min(x1, x2)
  const xMax = Math.max(x1, x2)
  const tol = 1

  return nodes.some((node) => {
    if (ignoreIds.has(node.id)) return false
    if (y <= node.y + tol || y >= node.y + node.height - tol) return false
    return xMax > node.x + tol && xMin < node.x + node.width - tol
  })
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Vertical trunks may only use gutters between / beside columns — never card interiors. */
export function buildGutterChannels(graphWidth: number, nodes: UpgradeGraphNode[]): number[] {
  const columnLefts = [...new Set(nodes.map((node) => node.x))].sort((a, b) => a - b)
  const xs = new Set<number>()

  const leftMargin = Math.max(10, PADDING / 2)
  const rightMargin = Math.min(graphWidth - 10, graphWidth - PADDING / 2)
  for (let lane = -2; lane <= 2; lane += 1) {
    xs.add(leftMargin + lane * UPGRADE_WIRE_PITCH)
    xs.add(rightMargin + lane * UPGRADE_WIRE_PITCH)
  }

  for (const left of columnLefts) {
    const gutterCenter = left - H_GAP / 2
    for (let lane = -2; lane <= 2; lane += 1) {
      xs.add(gutterCenter + lane * UPGRADE_WIRE_PITCH)
    }
    const rightGutter = left + UPGRADE_NODE_WIDTH + H_GAP / 2
    for (let lane = -2; lane <= 2; lane += 1) {
      xs.add(rightGutter + lane * UPGRADE_WIRE_PITCH)
    }
  }

  return [...xs]
    .sort((a, b) => a - b)
    .filter((x) => x >= 8 && x <= graphWidth - 8)
    .filter(
      (x, index, all) => index === 0 || Math.abs(x - all[index - 1]!) >= UPGRADE_WIRE_PITCH - 0.5,
    )
}
