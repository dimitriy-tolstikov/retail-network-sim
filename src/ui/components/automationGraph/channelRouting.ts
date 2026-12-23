import type { AutomationUnlockId } from '@/domain/automationUnlockCatalog'
import {
  H_GAP,
  UPGRADE_ARROW_GAP,
  UPGRADE_ENTRY_STUB,
  UPGRADE_SUB_ROW_GAP,
  UPGRADE_WIRE_CORRIDOR,
  UPGRADE_WIRE_PITCH,
} from './constants'
import { horizontalSegmentCrossesNode, verticalSegmentCrossesNode } from './geometry'
import { enforceOrthogonalPath, segmentsOfPoints, simplifyPoints } from './path'
import { corridorBand, pickTrackY, routeInterval } from './routeScoring'
import type { PathPoint, UpgradeGraphEdge, UpgradeGraphNode } from './types'

export function buildRoutePointsForChannel(
  edge: UpgradeGraphEdge,
  channelX: number,
  nodes: UpgradeGraphNode[],
  nodeById: Map<AutomationUnlockId, UpgradeGraphNode>,
  wireBelowLayer: Readonly<Record<number, number>>,
  usedHorizontal: Map<string, Set<number>>,
): PathPoint[] | null {
  const ignore = new Set<AutomationUnlockId>([edge.from, edge.to])
  const tipY = edge.toY - UPGRADE_ARROW_GAP
  const stubTopY = tipY - UPGRADE_ENTRY_STUB
  const source = nodeById.get(edge.from)!
  const target = nodeById.get(edge.to)!

  if (verticalSegmentCrossesNode(channelX, source.y + source.height, stubTopY, nodes, ignore)) {
    return null
  }

  const localApproachMax = stubTopY - 2
  const localApproachMin = Math.min(
    localApproachMax - UPGRADE_WIRE_PITCH,
    Math.max(target.y - UPGRADE_SUB_ROW_GAP + 8, stubTopY - UPGRADE_WIRE_PITCH * 4),
  )

  const approachKey = `approach:${edge.to}`
  const approachUsed = usedHorizontal.get(approachKey) ?? new Set<number>()
  const approachY = pickTrackY(
    stubTopY - UPGRADE_WIRE_PITCH,
    { min: localApproachMin, max: localApproachMax },
    channelX,
    edge.entryX,
    nodes,
    ignore,
    approachUsed,
  )

  // Always escape into a gutter below the source card when the drop to the layer
  // corridor would pierce same-layer cards in lower sub-rows.
  const leaveBand = corridorBand(wireBelowLayer[edge.fromLayer]!)
  const leaveYProbe = wireBelowLayer[edge.fromLayer]!
  const canDropStraightToCorridor = !verticalSegmentCrossesNode(
    edge.exitX,
    edge.fromY,
    leaveYProbe,
    nodes,
    ignore,
  )

  let points: PathPoint[]
  if (canDropStraightToCorridor) {
    const leaveKey = `leave:${edge.fromLayer}`
    const leaveUsed = usedHorizontal.get(leaveKey) ?? new Set<number>()
    const leaveY = pickTrackY(
      leaveYProbe,
      leaveBand,
      edge.exitX,
      channelX,
      nodes,
      ignore,
      leaveUsed,
    )
    if (horizontalSegmentCrossesNode(leaveY, edge.exitX, channelX, nodes, ignore)) return null
    if (verticalSegmentCrossesNode(channelX, leaveY, approachY, nodes, ignore)) return null
    points = [
      { x: edge.exitX, y: edge.fromY },
      { x: edge.exitX, y: leaveY },
      { x: channelX, y: leaveY },
      { x: channelX, y: approachY },
      { x: edge.entryX, y: approachY },
      { x: edge.entryX, y: tipY },
    ]
  } else {
    const escapeKey = `escape:${edge.from}`
    const escapeUsed = usedHorizontal.get(escapeKey) ?? new Set<number>()
    const gapBottom = source.y + source.height + UPGRADE_SUB_ROW_GAP - 6
    const escapeBand = {
      min: source.y + source.height + 6,
      max: Math.max(source.y + source.height + 6, gapBottom),
    }
    const escapeY = pickTrackY(
      source.y + source.height + UPGRADE_WIRE_PITCH,
      escapeBand,
      edge.exitX,
      channelX,
      nodes,
      ignore,
      escapeUsed,
    )
    if (horizontalSegmentCrossesNode(escapeY, edge.exitX, channelX, nodes, ignore)) return null
    if (verticalSegmentCrossesNode(channelX, escapeY, approachY, nodes, ignore)) return null
    points = [
      { x: edge.exitX, y: edge.fromY },
      { x: edge.exitX, y: escapeY },
      { x: channelX, y: escapeY },
      { x: channelX, y: approachY },
      { x: edge.entryX, y: approachY },
      { x: edge.entryX, y: tipY },
    ]
  }

  // Reject any built path that still pierces foreign cards (defensive).
  for (const seg of segmentsOfPoints(points)) {
    if (seg.vertical) {
      if (verticalSegmentCrossesNode(seg.x1, seg.y1, seg.y2, nodes, ignore)) return null
    } else if (horizontalSegmentCrossesNode(seg.y1, seg.x1, seg.x2, nodes, ignore)) {
      return null
    }
  }

  if (horizontalSegmentCrossesNode(approachY, channelX, edge.entryX, nodes, ignore)) return null
  return simplifyPoints(points)
}

export function commitHorizontalUsage(
  edge: UpgradeGraphEdge,
  points: PathPoint[],
  nodeById: Map<AutomationUnlockId, UpgradeGraphNode>,
  wireBelowLayer: Readonly<Record<number, number>>,
  usedHorizontal: Map<string, Set<number>>,
): void {
  const source = nodeById.get(edge.from)!
  const segs = segmentsOfPoints(points)
  for (const seg of segs) {
    if (seg.vertical) continue
    const y = seg.y1
    let key = `h:${y}`
    if (Math.abs(y - (wireBelowLayer[edge.fromLayer] ?? -999)) < UPGRADE_WIRE_CORRIDOR) {
      key = `leave:${edge.fromLayer}`
    } else if (y > source.y + source.height && y < source.y + source.height + UPGRADE_SUB_ROW_GAP) {
      key = `escape:${edge.from}`
    } else if (y < edge.toY) {
      key = `approach:${edge.to}`
    }
    const used = usedHorizontal.get(key) ?? new Set<number>()
    used.add(y)
    usedHorizontal.set(key, used)
  }
}

export function rankChannelCandidates(
  edge: UpgradeGraphEdge,
  gutters: number[],
  source: UpgradeGraphNode,
  target: UpgradeGraphNode,
  graphWidth: number,
): number[] {
  const { left, right } = routeInterval(edge, source, target)
  const preferredNearEntry =
    edge.entryX <= target.x + target.width / 2
      ? target.x - H_GAP / 2
      : target.x + target.width + H_GAP / 2

  const denser = new Set<number>()
  for (const gutter of gutters) {
    for (let lane = -3; lane <= 3; lane += 1) {
      denser.add(gutter + lane * UPGRADE_WIRE_PITCH)
    }
  }

  return [...denser]
    .filter((x) => x >= 8 && x <= graphWidth - 8)
    .sort((a, b) => {
      const aInside = a >= left - 1 && a <= right + 1 ? 0 : 1
      const bInside = b >= left - 1 && b <= right + 1 ? 0 : 1
      if (aInside !== bInside) return aInside - bInside
      const aNear = Math.abs(a - preferredNearEntry)
      const bNear = Math.abs(b - preferredNearEntry)
      if (aNear !== bNear) return aNear - bNear
      return Math.abs(a - edge.entryX) - Math.abs(b - edge.entryX)
    })
}

export function ensureVerticalEntry(points: PathPoint[], edge: UpgradeGraphEdge): PathPoint[] {
  const tipY = edge.toY - UPGRADE_ARROW_GAP
  const ensured = enforceOrthogonalPath(simplifyPoints([...points]))
  const end = ensured[ensured.length - 1]
  if (!end || Math.abs(end.x - edge.entryX) > 0.5 || Math.abs(end.y - tipY) > 0.5) {
    if (!end || Math.abs(end.x - edge.entryX) > 0.5) {
      ensured.push({ x: edge.entryX, y: end?.y ?? tipY - UPGRADE_ENTRY_STUB })
    }
    ensured.push({ x: edge.entryX, y: tipY })
  }
  const prev = ensured[ensured.length - 2]
  const last = ensured[ensured.length - 1]!
  if (!prev || Math.abs(prev.x - last.x) > 0.5 || last.y - prev.y < UPGRADE_ENTRY_STUB - 0.5) {
    const stubTop = tipY - UPGRADE_ENTRY_STUB
    if (prev && Math.abs(prev.x - edge.entryX) < 0.5) {
      const newStubY = Math.min(prev.y, stubTop)
      const beforePrev = ensured[ensured.length - 3]
      const keepsHorizontalElbow =
        beforePrev &&
        Math.abs(beforePrev.x - edge.entryX) > 0.5 &&
        Math.abs(beforePrev.y - prev.y) < 0.5
      if (keepsHorizontalElbow && newStubY < prev.y - 0.5) {
        ensured[ensured.length - 3] = { x: beforePrev!.x, y: newStubY }
        ensured[ensured.length - 2] = { x: edge.entryX, y: newStubY }
      } else {
        ensured[ensured.length - 2] = { x: edge.entryX, y: newStubY }
      }
    } else if (prev) {
      ensured.splice(
        ensured.length - 1,
        0,
        { x: edge.entryX, y: prev.y },
        { x: edge.entryX, y: stubTop },
      )
    } else {
      ensured.splice(ensured.length - 1, 0, { x: edge.entryX, y: stubTop })
    }
    ensured[ensured.length - 1] = { x: edge.entryX, y: tipY }
  }
  return simplifyPoints(ensured)
}
