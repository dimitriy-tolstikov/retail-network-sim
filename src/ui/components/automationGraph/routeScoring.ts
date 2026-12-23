import type { AutomationUnlockId } from '@/domain/automationUnlockCatalog'
import { H_GAP, UPGRADE_ENTRY_STUB, UPGRADE_WIRE_CORRIDOR, UPGRADE_WIRE_PITCH } from './constants'
import { clamp, horizontalSegmentCrossesNode } from './geometry'
import { segmentsCrossInterior, segmentsOfPoints, segmentsOverlapParallel } from './path'
import type {
  OrthoSeg,
  PathPoint,
  RoutePlan,
  TrunkReservation,
  UpgradeGraphEdge,
  UpgradeGraphNode,
} from './types'

export function countPairConflicts(
  a: PathPoint[],
  b: PathPoint[],
): { crosses: number; overlaps: number } {
  const segsA = segmentsOfPoints(a)
  const segsB = segmentsOfPoints(b)
  let crosses = 0
  let overlaps = 0
  for (const segA of segsA) {
    for (const segB of segsB) {
      if (segmentsCrossInterior(segA, segB)) crosses += 1
      if (segmentsOverlapParallel(segA, segB)) overlaps += 1
    }
  }
  return { crosses, overlaps }
}

export function routeConflictScore(candidate: PathPoint[], others: RoutePlan[]): number {
  let score = 0
  for (const other of others) {
    const { crosses, overlaps } = countPairConflicts(candidate, other.points)
    score += crosses * 100 + overlaps * 250
  }
  return score
}

export function corridorBand(wireY: number): { min: number; max: number } {
  return {
    min: wireY - UPGRADE_WIRE_CORRIDOR / 2 + 8,
    max: wireY + UPGRADE_WIRE_CORRIDOR / 2 - 8,
  }
}

export function pickTrackY(
  baseY: number,
  band: { min: number; max: number },
  fromX: number,
  toX: number,
  nodes: UpgradeGraphNode[],
  ignore: ReadonlySet<AutomationUnlockId>,
  used: ReadonlySet<number>,
): number {
  const candidates: number[] = [baseY]
  for (let lane = 1; lane <= 6; lane += 1) {
    candidates.push(baseY + lane * UPGRADE_WIRE_PITCH, baseY - lane * UPGRADE_WIRE_PITCH)
  }
  for (const y of candidates) {
    if (y < band.min || y > band.max) continue
    if ([...used].some((other) => Math.abs(other - y) < UPGRADE_WIRE_PITCH - 0.5)) continue
    if (horizontalSegmentCrossesNode(y, fromX, toX, nodes, ignore)) continue
    return y
  }
  return clamp(baseY, band.min, band.max)
}

export function trunkConflictsReservation(
  x: number,
  y1: number,
  y2: number,
  reserved: readonly TrunkReservation[],
): boolean {
  const yMin = Math.min(y1, y2)
  const yMax = Math.max(y1, y2)
  return reserved.some((item) => {
    if (Math.abs(item.x - x) >= UPGRADE_WIRE_PITCH - 0.5) return false
    return Math.min(item.yMax, yMax) - Math.max(item.yMin, yMin) >= 10
  })
}

export function routeInterval(
  edge: UpgradeGraphEdge,
  source: UpgradeGraphNode,
  target: UpgradeGraphNode,
): { left: number; right: number } {
  // Allow gutters beside the source/target cards, not only the port X values —
  // entry ports sit on the card, while clear vertical trunks run in adjacent gutters.
  return {
    left: Math.min(edge.exitX, edge.entryX, source.x - H_GAP / 2, target.x - H_GAP / 2),
    right: Math.max(
      edge.exitX,
      edge.entryX,
      source.x + source.width + H_GAP / 2,
      target.x + target.width + H_GAP / 2,
    ),
  }
}

export function zBendPenalty(channelX: number, interval: { left: number; right: number }): number {
  // Channel outside the source/target span forces an avoidable Z and extra crossings.
  if (channelX < interval.left - 1 || channelX > interval.right + 1) {
    const overshoot =
      channelX < interval.left ? interval.left - channelX : channelX - interval.right
    return 800 + overshoot * 2
  }
  return 0
}

export function cardEdgePenalty(channelX: number, nodes: UpgradeGraphNode[]): number {
  let penalty = 0
  for (const node of nodes) {
    const distLeft = Math.abs(channelX - node.x)
    const distRight = Math.abs(channelX - (node.x + node.width))
    const dist = Math.min(distLeft, distRight)
    if (dist < 6) penalty += 80
    else if (dist < 12) penalty += 25
  }
  return penalty
}

export function trunkSpan(points: PathPoint[]): TrunkReservation | null {
  const vertical = segmentsOfPoints(points).filter((seg) => seg.vertical)
  // Longest vertical is the trunk through gutters (skip short stubs).
  let best: OrthoSeg | null = null
  for (const seg of vertical) {
    const len = Math.abs(seg.y2 - seg.y1)
    if (len < UPGRADE_ENTRY_STUB + 4) continue
    if (!best || len > Math.abs(best.y2 - best.y1)) best = seg
  }
  if (!best) return null
  return {
    x: best.x1,
    yMin: Math.min(best.y1, best.y2),
    yMax: Math.max(best.y1, best.y2),
  }
}
