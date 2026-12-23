import type { AutomationUnlockId } from '@/domain/automationUnlockCatalog'
import { UPGRADE_ENTRY_STUB, UPGRADE_WIRE_PITCH } from './constants'
import { horizontalSegmentCrossesNode, verticalSegmentCrossesNode } from './geometry'
import {
  enforceOrthogonalPath,
  segmentsOfPoints,
  segmentsOverlapParallel,
  simplifyPoints,
} from './path'
import { routeConflictScore, routeInterval, trunkSpan, zBendPenalty } from './routeScoring'
import type { PathPoint, RoutePlan, UpgradeGraphLayout, UpgradeGraphNode } from './types'

/** Y-extent of every point on an interior vertical column (full trunk, not one overlap slice). */
function verticalColumnExtents(
  points: PathPoint[],
  x: number,
): { yMin: number; yMax: number } | null {
  const ys: number[] = []
  for (let index = 0; index < points.length; index += 1) {
    if (index === 0 || index === points.length - 1) continue
    const point = points[index]!
    if (Math.abs(point.x - x) < 0.5) ys.push(point.y)
  }
  if (ys.length < 2) return null
  return { yMin: Math.min(...ys), yMax: Math.max(...ys) }
}

export function removeStaircaseJogs(
  points: PathPoint[],
  nodes: UpgradeGraphNode[],
  ignore: ReadonlySet<AutomationUnlockId>,
): PathPoint[] {
  let pts = simplifyPoints(points)
  let changed = true
  while (changed) {
    changed = false
    for (let index = 1; index < pts.length - 2; index += 1) {
      const a = pts[index - 1]!
      const b = pts[index]!
      const c = pts[index + 1]!
      const d = pts[index + 2]!
      const x1 = b.x
      const x2 = c.x
      if (Math.abs(x1 - x2) < 0.5) continue
      if (Math.abs(b.y - c.y) > 0.5) continue
      if (Math.abs(a.x - b.x) > 0.5 || Math.abs(c.x - d.x) > 0.5) continue
      const stepWidth = Math.abs(x2 - x1)
      if (stepWidth > UPGRADE_WIRE_PITCH * 3 + 0.5) continue

      const y1 = a.y
      const y3 = d.y
      const targetX = x2
      const candidate = simplifyPoints([
        ...pts.slice(0, index - 1),
        { x: x1, y: y1 },
        { x: targetX, y: y1 },
        { x: targetX, y: y3 },
        ...pts.slice(index + 3),
      ])
      let valid = true
      for (const seg of segmentsOfPoints(candidate)) {
        if (seg.vertical) {
          if (verticalSegmentCrossesNode(seg.x1, seg.y1, seg.y2, nodes, ignore)) valid = false
        } else if (horizontalSegmentCrossesNode(seg.y1, seg.x1, seg.x2, nodes, ignore)) {
          valid = false
        }
      }
      if (!valid) continue
      pts = candidate
      changed = true
      break
    }
  }
  return simplifyPoints(pts)
}

function shiftVerticalTrunk(
  points: PathPoint[],
  fromX: number,
  toX: number,
  yMin: number,
  yMax: number,
): PathPoint[] {
  return enforceOrthogonalPath(
    simplifyPoints(
      points.map((point, index) => {
        // Never move the true endpoints (exit / entry ports).
        if (index === 0 || index === points.length - 1) return point
        if (Math.abs(point.x - fromX) < 0.5 && point.y >= yMin - 0.5 && point.y <= yMax + 0.5) {
          return { ...point, x: toX }
        }
        return point
      }),
    ),
  )
}

function shiftHorizontalRun(
  points: PathPoint[],
  fromY: number,
  toY: number,
  xMin: number,
  xMax: number,
): PathPoint[] {
  let runMin = xMin
  let runMax = xMax
  for (const point of points) {
    if (Math.abs(point.y - fromY) < 0.5) {
      runMin = Math.min(runMin, point.x)
      runMax = Math.max(runMax, point.x)
    }
  }
  return enforceOrthogonalPath(
    simplifyPoints(
      points.map((point) => {
        if (Math.abs(point.y - fromY) < 0.5 && point.x >= runMin - 0.5 && point.x <= runMax + 0.5) {
          return { ...point, y: toY }
        }
        return point
      }),
    ),
  )
}

/** Last-resort PCB separation when two trunks still share a lane. */
export function separateParallelOverlaps(routes: RoutePlan[], layout: UpgradeGraphLayout): void {
  for (let pass = 0; pass < 8; pass += 1) {
    let moved = false
    for (let i = 0; i < routes.length; i += 1) {
      for (let j = i + 1; j < routes.length; j += 1) {
        const edge = layout.edges[j]!
        const source = layout.nodes.find((node) => node.id === edge.from)!
        const target = layout.nodes.find((node) => node.id === edge.to)!
        const interval = routeInterval(edge, source, target)
        const segsA = segmentsOfPoints(routes[i]!.points)
        const segsB = segmentsOfPoints(routes[j]!.points)
        const others = routes.filter((_, index) => index !== j)

        for (const segA of segsA) {
          for (const segB of segsB) {
            if (!segmentsOverlapParallel(segA, segB)) continue

            if (segB.vertical) {
              // Only nudge the long trunk, never the short exit/entry stubs.
              if (Math.abs(segB.y1 - segB.y2) < UPGRADE_ENTRY_STUB + 8) continue
              const trunk = trunkSpan(routes[j]!.points)
              const column =
                trunk && Math.abs(trunk.x - segB.x1) < 0.5
                  ? { yMin: trunk.yMin, yMax: trunk.yMax }
                  : verticalColumnExtents(routes[j]!.points, segB.x1)
              const yMin = column?.yMin ?? Math.min(segB.y1, segB.y2)
              const yMax = column?.yMax ?? Math.max(segB.y1, segB.y2)
              let bestPoints: PathPoint[] | null = null
              let bestScore = Number.POSITIVE_INFINITY
              for (const dir of [1, -1, 2, -2, 3, -3]) {
                const nextX = segB.x1 + dir * UPGRADE_WIRE_PITCH
                if (nextX < interval.left - 1 || nextX > interval.right + 1) continue
                if (verticalSegmentCrossesNode(nextX, yMin, yMax, layout.nodes, new Set())) continue
                const nextPoints = shiftVerticalTrunk(routes[j]!.points, segB.x1, nextX, yMin, yMax)
                const score = routeConflictScore(nextPoints, others) + zBendPenalty(nextX, interval)
                if (score < bestScore) {
                  bestScore = score
                  bestPoints = nextPoints
                }
              }
              if (!bestPoints) continue
              routes[j]!.points = bestPoints
              const span = trunkSpan(bestPoints)
              if (span) routes[j]!.channelX = span.x
              moved = true
              continue
            }

            // Horizontal bus / approach overlaps.
            const xMin = Math.min(segB.x1, segB.x2)
            const xMax = Math.max(segB.x1, segB.x2)
            let bestPoints: PathPoint[] | null = null
            let bestScore = Number.POSITIVE_INFINITY
            for (const dir of [1, -1, 2, -2]) {
              const nextY = segB.y1 + dir * UPGRADE_WIRE_PITCH
              if (horizontalSegmentCrossesNode(nextY, xMin, xMax, layout.nodes, new Set())) continue
              const nextPoints = shiftHorizontalRun(routes[j]!.points, segB.y1, nextY, xMin, xMax)
              const score = routeConflictScore(nextPoints, others)
              if (score < bestScore) {
                bestScore = score
                bestPoints = nextPoints
              }
            }
            if (!bestPoints) continue
            routes[j]!.points = bestPoints
            moved = true
          }
        }
      }
    }
    if (!moved) break
  }
}
