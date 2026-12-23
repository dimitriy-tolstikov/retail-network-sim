import type { AutomationUnlockId } from '@/domain/automationUnlockCatalog'
import { UPGRADE_ARROW_GAP, UPGRADE_ENTRY_STUB } from './constants'
import { buildGutterChannels, verticalSegmentCrossesNode } from './geometry'
import { enforceOrthogonalPath, pathLength, pathToD } from './path'
import {
  buildRoutePointsForChannel,
  commitHorizontalUsage,
  ensureVerticalEntry,
  rankChannelCandidates,
} from './channelRouting'
import {
  cardEdgePenalty,
  routeConflictScore,
  routeInterval,
  trunkConflictsReservation,
  trunkSpan,
  zBendPenalty,
} from './routeScoring'
import { removeStaircaseJogs, separateParallelOverlaps } from './overlapSeparation'
import type {
  PathPoint,
  RoutePlan,
  TrunkReservation,
  UpgradeGraphEdge,
  UpgradeGraphLayout,
  UpgradeGraphNode,
} from './types'

function pickBestRouteForEdge(
  edge: UpgradeGraphEdge,
  edgeIndex: number,
  layout: UpgradeGraphLayout,
  nodeById: Map<AutomationUnlockId, UpgradeGraphNode>,
  gutters: number[],
  usedHorizontal: Map<string, Set<number>>,
  reservedTrunks: TrunkReservation[],
  others: RoutePlan[],
): RoutePlan {
  const tipY = edge.toY - UPGRADE_ARROW_GAP
  const ignore = new Set<AutomationUnlockId>([edge.from, edge.to])

  // Straight drop when ports align and the column is clear.
  if (
    Math.abs(edge.exitX - edge.entryX) < 0.5 &&
    !verticalSegmentCrossesNode(edge.exitX, edge.fromY, tipY, layout.nodes, ignore) &&
    !trunkConflictsReservation(edge.exitX, edge.fromY, tipY, reservedTrunks)
  ) {
    const points = ensureVerticalEntry(
      [
        { x: edge.exitX, y: edge.fromY },
        { x: edge.exitX, y: tipY },
      ],
      edge,
    )
    return { edgeIndex, channelX: edge.exitX, points }
  }

  const source = nodeById.get(edge.from)!
  const target = nodeById.get(edge.to)!
  const interval = routeInterval(edge, source, target)
  const ranked = rankChannelCandidates(edge, gutters, source, target, layout.width)

  function scoreCandidate(channelX: number, points: PathPoint[]): number {
    const conflicts = routeConflictScore(points, others)
    const reservedPenalty = trunkConflictsReservation(channelX, edge.fromY, tipY, reservedTrunks)
      ? 90
      : 0
    return (
      conflicts +
      reservedPenalty +
      zBendPenalty(channelX, interval) +
      cardEdgePenalty(channelX, layout.nodes) +
      pathLength(points) * 0.02
    )
  }

  function tryChannels(candidates: number[]): RoutePlan | null {
    let best: RoutePlan | null = null
    let bestScore = Number.POSITIVE_INFINITY
    for (const channelX of candidates) {
      const raw = buildRoutePointsForChannel(
        edge,
        channelX,
        layout.nodes,
        nodeById,
        layout.wireBelowLayer,
        usedHorizontal,
      )
      if (!raw) continue
      const points = ensureVerticalEntry(raw, edge)
      const score = scoreCandidate(channelX, points)
      if (score < bestScore) {
        bestScore = score
        best = { edgeIndex, channelX, points }
      }
    }
    return best
  }

  // Adjacent-layer edges: stay within the source/target span (avoids pointless Z-bends).
  // Longer edges may use a side bus if it scores better on crossings.
  const inside = ranked.filter((x) => x >= interval.left - 1 && x <= interval.right + 1)
  const outside = ranked.filter((x) => x < interval.left - 1 || x > interval.right + 1)
  if (edge.toLayer <= edge.fromLayer + 1) {
    const bestInside = tryChannels(inside)
    if (bestInside) return bestInside
    const bestOutside = tryChannels(outside)
    if (bestOutside) return bestOutside
  } else {
    const bestAny = tryChannels([...inside, ...outside])
    if (bestAny) return bestAny
  }

  return {
    edgeIndex,
    channelX: edge.entryX,
    points: ensureVerticalEntry(
      [
        { x: edge.exitX, y: edge.fromY },
        { x: edge.exitX, y: tipY - UPGRADE_ENTRY_STUB },
        { x: edge.entryX, y: tipY - UPGRADE_ENTRY_STUB },
        { x: edge.entryX, y: tipY },
      ],
      edge,
    ),
  }
}

function refineRoutesForFewerCrossings(
  routes: RoutePlan[],
  layout: UpgradeGraphLayout,
  nodeById: Map<AutomationUnlockId, UpgradeGraphNode>,
  gutters: number[],
): void {
  for (let pass = 0; pass < 4; pass += 1) {
    let improved = false
    for (let index = 0; index < routes.length; index += 1) {
      const edge = layout.edges[index]!
      const others = routes.filter((_, otherIndex) => otherIndex !== index)
      const reserved = others
        .map((route) => trunkSpan(route.points))
        .filter((item): item is TrunkReservation => item !== null)

      // Fresh horizontal usage from the other routes only.
      const usedHorizontal = new Map<string, Set<number>>()
      for (const other of others) {
        commitHorizontalUsage(
          layout.edges[other.edgeIndex]!,
          other.points,
          nodeById,
          layout.wireBelowLayer,
          usedHorizontal,
        )
      }

      const source = nodeById.get(edge.from)!
      const target = nodeById.get(edge.to)!
      const interval = routeInterval(edge, source, target)
      const current = routes[index]!
      const currentScore =
        routeConflictScore(current.points, others) +
        zBendPenalty(current.channelX, interval) +
        cardEdgePenalty(current.channelX, layout.nodes)

      const candidate = pickBestRouteForEdge(
        edge,
        index,
        layout,
        nodeById,
        gutters,
        usedHorizontal,
        reserved,
        others,
      )
      const candidateScore =
        routeConflictScore(candidate.points, others) +
        zBendPenalty(candidate.channelX, interval) +
        cardEdgePenalty(candidate.channelX, layout.nodes)

      if (candidateScore + 0.5 < currentScore) {
        routes[index] = candidate
        improved = true
      }
    }
    if (!improved) break
  }
}

export function buildUpgradeEdgePaths(layout: UpgradeGraphLayout): string[] {
  const gutters = buildGutterChannels(layout.width, layout.nodes)
  const nodeById = new Map(layout.nodes.map((node) => [node.id, node]))
  const usedHorizontal = new Map<string, Set<number>>()
  const reservedTrunks: TrunkReservation[] = []
  const routes: RoutePlan[] = []

  // Route short / local edges first so long trunks dodge them.
  const order = layout.edges
    .map((edge, edgeIndex) => ({
      edgeIndex,
      span: Math.abs(edge.entryX - edge.exitX) + (edge.toLayer - edge.fromLayer) * 200,
    }))
    .sort((a, b) => a.span - b.span || a.edgeIndex - b.edgeIndex)

  const placed = new Map<number, RoutePlan>()
  for (const { edgeIndex } of order) {
    const edge = layout.edges[edgeIndex]!
    const others = [...placed.values()]
    const route = pickBestRouteForEdge(
      edge,
      edgeIndex,
      layout,
      nodeById,
      gutters,
      usedHorizontal,
      reservedTrunks,
      others,
    )
    placed.set(edgeIndex, route)
    commitHorizontalUsage(edge, route.points, nodeById, layout.wireBelowLayer, usedHorizontal)
    const span = trunkSpan(route.points)
    if (span) reservedTrunks.push(span)
  }

  for (let index = 0; index < layout.edges.length; index += 1) {
    routes.push(placed.get(index)!)
  }

  refineRoutesForFewerCrossings(routes, layout, nodeById, gutters)
  separateParallelOverlaps(routes, layout)
  refineRoutesForFewerCrossings(routes, layout, nodeById, gutters)
  separateParallelOverlaps(routes, layout)

  for (const route of routes) {
    const edge = layout.edges[route.edgeIndex]!
    const ignore = new Set<AutomationUnlockId>([edge.from, edge.to])
    route.points = removeStaircaseJogs(route.points, layout.nodes, ignore)
    route.points = ensureVerticalEntry(enforceOrthogonalPath(route.points), edge)
    const span = trunkSpan(route.points)
    if (span) route.channelX = span.x
  }

  return routes.map((route) => pathToD(route.points))
}
