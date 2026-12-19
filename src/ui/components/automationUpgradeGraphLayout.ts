import {
  AUTOMATION_UNLOCKS,
  getUnlockDef,
  type AutomationUnlockId,
} from '@/domain/automationUnlockCatalog'

export const UPGRADE_NODES_PER_ROW = 2
export const UPGRADE_NODE_WIDTH = 184
export const UPGRADE_NODE_HEIGHT = 138
export const UPGRADE_SUB_ROW_GAP = 32
/** Empty band below a depth level where connectors run (no cards). */
export const UPGRADE_WIRE_CORRIDOR = 36
/** Gap between arrow tip and target card top edge. */
export const UPGRADE_ARROW_GAP = 2
/** Marker triangle length in user units (must match SVG marker tip). */
export const UPGRADE_ARROW_LENGTH = 8
/** Parallel track spacing for bus / channel separation (PCB-style). */
export const UPGRADE_WIRE_PITCH = 8
/** Final vertical stub length above the card before the arrow tip. */
export const UPGRADE_ENTRY_STUB = 14
/** Inset of first/last ports from card sides. */
export const UPGRADE_PORT_INSET = 28

const H_GAP = 48
const PADDING = 28

export type UpgradeGraphEdge = {
  from: AutomationUnlockId
  to: AutomationUnlockId
  fromLayer: number
  toLayer: number
  fromX: number
  fromY: number
  toX: number
  toY: number
  /** Bottom-side exit port X on the source card. */
  exitX: number
  /** Top-side entry port X on the target card. */
  entryX: number
}

export type UpgradeGraphNode = {
  id: AutomationUnlockId
  layer: number
  subRow: number
  x: number
  y: number
  width: number
  height: number
}

export type UpgradeGraphLayout = {
  nodes: UpgradeGraphNode[]
  edges: UpgradeGraphEdge[]
  width: number
  height: number
  layerCount: number
  /** Y center of connector corridor below each depth layer index */
  wireBelowLayer: Readonly<Record<number, number>>
  /** Y positions for dashed guides between depth bands */
  corridorDividerYs: number[]
}

const PURCHASABLE_IDS = AUTOMATION_UNLOCKS.filter((def) => def.purchasable).map((def) => def.id)
const PURCHASABLE_SET = new Set(PURCHASABLE_IDS)

function purchasableRequires(id: AutomationUnlockId): AutomationUnlockId[] {
  const def = getUnlockDef(id)
  if (!def) return []
  return def.requires.filter((req) => PURCHASABLE_SET.has(req))
}

function computeLayer(id: AutomationUnlockId, cache: Map<AutomationUnlockId, number>): number {
  const cached = cache.get(id)
  if (cached !== undefined) return cached

  const reqs = purchasableRequires(id)
  if (reqs.length === 0) {
    cache.set(id, 0)
    return 0
  }

  const layer = 1 + Math.max(...reqs.map((req) => computeLayer(req, cache)))
  cache.set(id, layer)
  return layer
}

function titleCompare(a: AutomationUnlockId, b: AutomationUnlockId): number {
  return (getUnlockDef(a)?.title ?? a).localeCompare(getUnlockDef(b)?.title ?? '', 'ru')
}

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

type LayerOrders = Map<number, AutomationUnlockId[]>

function buildAdjacency(): {
  childrenOf: Map<AutomationUnlockId, AutomationUnlockId[]>
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>
  layerOf: Map<AutomationUnlockId, number>
  byLayer: Map<number, AutomationUnlockId[]>
} {
  const layerOf = new Map<AutomationUnlockId, number>()
  const byLayer = new Map<number, AutomationUnlockId[]>()
  const childrenOf = new Map<AutomationUnlockId, AutomationUnlockId[]>()
  const parentsOf = new Map<AutomationUnlockId, AutomationUnlockId[]>()

  for (const id of PURCHASABLE_IDS) {
    const layer = computeLayer(id, layerOf)
    const bucket = byLayer.get(layer) ?? []
    bucket.push(id)
    byLayer.set(layer, bucket)
    parentsOf.set(id, purchasableRequires(id))
    childrenOf.set(id, [])
  }

  for (const id of PURCHASABLE_IDS) {
    for (const parentId of parentsOf.get(id) ?? []) {
      childrenOf.get(parentId)!.push(id)
    }
  }

  for (const ids of byLayer.values()) {
    ids.sort(titleCompare)
  }

  return { childrenOf, parentsOf, layerOf, byLayer }
}

function indexMap(order: AutomationUnlockId[]): Map<AutomationUnlockId, number> {
  return new Map(order.map((id, index) => [id, index]))
}

function countLayerCrossings(
  upper: AutomationUnlockId[],
  lower: AutomationUnlockId[],
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
): number {
  const upperIndex = indexMap(upper)
  const lowerIndex = indexMap(lower)
  const pairs: Array<[number, number]> = []

  for (const child of lower) {
    for (const parent of parentsOf.get(child) ?? []) {
      const ui = upperIndex.get(parent)
      const li = lowerIndex.get(child)
      if (ui === undefined || li === undefined) continue
      pairs.push([ui, li])
    }
  }

  let crossings = 0
  for (let i = 0; i < pairs.length; i += 1) {
    for (let j = i + 1; j < pairs.length; j += 1) {
      const [a1, b1] = pairs[i]!
      const [a2, b2] = pairs[j]!
      if ((a1 - a2) * (b1 - b2) < 0) crossings += 1
    }
  }
  return crossings
}

function countAllCrossings(
  orders: LayerOrders,
  layers: number[],
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
): number {
  let total = 0
  for (let index = 0; index < layers.length - 1; index += 1) {
    const upperLayer = layers[index]!
    const lowerLayer = layers[index + 1]!
    total += countLayerCrossings(orders.get(upperLayer)!, orders.get(lowerLayer)!, parentsOf)
  }
  return total
}

function barycenterReorder(
  movable: AutomationUnlockId[],
  fixed: AutomationUnlockId[],
  neighborsOf: (id: AutomationUnlockId) => AutomationUnlockId[],
): AutomationUnlockId[] {
  const fixedIndex = indexMap(fixed)
  return [...movable].sort((a, b) => {
    const aNeighbors = neighborsOf(a)
      .map((id) => fixedIndex.get(id))
      .filter((value): value is number => value !== undefined)
    const bNeighbors = neighborsOf(b)
      .map((id) => fixedIndex.get(id))
      .filter((value): value is number => value !== undefined)
    const aBar =
      aNeighbors.length > 0 ? aNeighbors.reduce((s, n) => s + n, 0) / aNeighbors.length : -1
    const bBar =
      bNeighbors.length > 0 ? bNeighbors.reduce((s, n) => s + n, 0) / bNeighbors.length : -1
    if (aBar !== bBar) return aBar - bBar
    return titleCompare(a, b)
  })
}

function improveOrdersBySwaps(
  orders: LayerOrders,
  layers: number[],
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
): boolean {
  let improved = false
  for (const layer of layers) {
    if (layer === 0) continue
    const ids = orders.get(layer)!
    let bestScore = countAllCrossings(orders, layers, parentsOf)
    let bestI = -1
    let bestJ = -1
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const tmp = ids[i]!
        ids[i] = ids[j]!
        ids[j] = tmp
        const score = countAllCrossings(orders, layers, parentsOf)
        if (score < bestScore) {
          bestScore = score
          bestI = i
          bestJ = j
        }
        ids[j] = ids[i]!
        ids[i] = tmp
      }
    }
    if (bestI >= 0) {
      const tmp = ids[bestI]!
      ids[bestI] = ids[bestJ]!
      ids[bestJ] = tmp
      improved = true
    }
  }
  return improved
}

function permutationsOf<T>(items: T[]): T[][] {
  if (items.length <= 1) return [[...items]]
  const result: T[][] = []
  for (let index = 0; index < items.length; index += 1) {
    const head = items[index]!
    const rest = items.filter((_, i) => i !== index)
    for (const tail of permutationsOf(rest)) result.push([head, ...tail])
  }
  return result
}

/** Exact layer order for small layers (n ≤ 7); graph is tiny enough. */
function exhaustiveImproveLayer(
  layer: number,
  orders: LayerOrders,
  layers: number[],
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
): void {
  const ids = orders.get(layer)
  if (!ids || ids.length < 2 || ids.length > 7) return
  let best = [...ids]
  let bestScore = countAllCrossings(orders, layers, parentsOf)
  for (const perm of permutationsOf(ids)) {
    orders.set(layer, perm)
    const score = countAllCrossings(orders, layers, parentsOf)
    if (score < bestScore) {
      bestScore = score
      best = [...perm]
    }
  }
  orders.set(layer, best)
}

/**
 * Reorder nodes inside each depth layer (order is free) for fewer crossings.
 * Sugiyama barycenter sweeps across several seeds, then pairwise swap polish.
 */
function minimizeCrossings(
  byLayer: Map<number, AutomationUnlockId[]>,
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
  childrenOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
): LayerOrders {
  const layers = [...byLayer.keys()].sort((a, b) => a - b)
  const seeds: AutomationUnlockId[][] = [
    [...byLayer.get(0)!].sort(titleCompare),
    [...byLayer.get(0)!].sort((a, b) => titleCompare(b, a)),
  ]

  const curated = ['onec-core'] as AutomationUnlockId[]
  const rest = byLayer
    .get(0)!
    .filter((id) => id !== 'onec-core')
    .sort(titleCompare)
  seeds.push([...curated, ...rest])

  let best: LayerOrders | null = null
  let bestScore = Number.POSITIVE_INFINITY

  for (const seed of seeds) {
    const orders: LayerOrders = new Map()
    orders.set(0, [...seed])
    for (const layer of layers) {
      if (layer === 0) continue
      orders.set(layer, [...byLayer.get(layer)!])
    }

    for (let pass = 0; pass < 8; pass += 1) {
      for (let index = 1; index < layers.length; index += 1) {
        const layer = layers[index]!
        const prev = layers[index - 1]!
        orders.set(
          layer,
          barycenterReorder(orders.get(layer)!, orders.get(prev)!, (id) => parentsOf.get(id) ?? []),
        )
      }
      for (let index = layers.length - 2; index >= 0; index -= 1) {
        const layer = layers[index]!
        const next = layers[index + 1]!
        orders.set(
          layer,
          barycenterReorder(
            orders.get(layer)!,
            orders.get(next)!,
            (id) => childrenOf.get(id) ?? [],
          ),
        )
      }
    }

    for (let round = 0; round < 12; round += 1) {
      if (!improveOrdersBySwaps(orders, layers, parentsOf)) break
    }
    // Exact search on compact layers after the heuristic polish.
    for (const layer of [...layers].reverse()) {
      exhaustiveImproveLayer(layer, orders, layers, parentsOf)
    }
    for (let round = 0; round < 8; round += 1) {
      if (!improveOrdersBySwaps(orders, layers, parentsOf)) break
    }

    const score = countAllCrossings(orders, layers, parentsOf)
    if (score < bestScore) {
      bestScore = score
      best = new Map([...orders.entries()].map(([layer, ids]) => [layer, [...ids]]))
    }
  }

  return best ?? new Map([...byLayer.entries()].map(([layer, ids]) => [layer, [...ids]]))
}

function verticalSegmentCrossesNode(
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

function horizontalSegmentCrossesNode(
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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Vertical trunks may only use gutters between / beside columns — never card interiors. */
function buildGutterChannels(graphWidth: number, nodes: UpgradeGraphNode[]): number[] {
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

type PathPoint = { x: number; y: number }

function pathToD(points: PathPoint[]): string {
  if (points.length === 0) return ''
  const [first, ...rest] = points
  return [`M ${first!.x} ${first!.y}`, ...rest.map((point) => `L ${point.x} ${point.y}`)].join(' ')
}

function simplifyPoints(points: PathPoint[]): PathPoint[] {
  if (points.length <= 2) return points
  const result: PathPoint[] = [points[0]!]
  for (let index = 1; index < points.length - 1; index += 1) {
    const prev = result[result.length - 1]!
    const cur = points[index]!
    const next = points[index + 1]!
    const collinear =
      (Math.abs(prev.x - cur.x) < 0.5 && Math.abs(cur.x - next.x) < 0.5) ||
      (Math.abs(prev.y - cur.y) < 0.5 && Math.abs(cur.y - next.y) < 0.5)
    if (!collinear) result.push(cur)
  }
  result.push(points[points.length - 1]!)
  return result
}

/** Split any accidental diagonal into a horizontal + vertical elbow. */
function enforceOrthogonalPath(points: PathPoint[]): PathPoint[] {
  if (points.length < 2) return points
  const out: PathPoint[] = [points[0]!]
  for (let index = 1; index < points.length; index += 1) {
    const prev = out[out.length - 1]!
    const cur = points[index]!
    const vertical = Math.abs(prev.x - cur.x) < 0.5
    const horizontal = Math.abs(prev.y - cur.y) < 0.5
    if (vertical || horizontal) {
      out.push(cur)
      continue
    }
    out.push({ x: cur.x, y: prev.y })
    out.push(cur)
  }
  return simplifyPoints(out)
}

type OrthoSeg = { x1: number; y1: number; x2: number; y2: number; vertical: boolean }

type RoutePlan = {
  edgeIndex: number
  channelX: number
  points: PathPoint[]
}

type TrunkReservation = { x: number; yMin: number; yMax: number }

function segmentsOfPoints(points: PathPoint[]): OrthoSeg[] {
  const segments: OrthoSeg[] = []
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1]!
    const b = points[index]!
    if (Math.hypot(a.x - b.x, a.y - b.y) < 3) continue
    segments.push({
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      vertical: Math.abs(a.x - b.x) < 0.5,
    })
  }
  return segments
}

/** Interior orthogonal crossing (T-joints at shared endpoints do not count). */
function segmentsCrossInterior(a: OrthoSeg, b: OrthoSeg): boolean {
  if (a.vertical === b.vertical) return false
  const vertical = a.vertical ? a : b
  const horizontal = a.vertical ? b : a
  const x = vertical.x1
  const y = horizontal.y1
  const yMin = Math.min(vertical.y1, vertical.y2)
  const yMax = Math.max(vertical.y1, vertical.y2)
  const xMin = Math.min(horizontal.x1, horizontal.x2)
  const xMax = Math.max(horizontal.x1, horizontal.x2)
  return x > xMin + 1 && x < xMax - 1 && y > yMin + 1 && y < yMax - 1
}

function segmentsOverlapParallel(a: OrthoSeg, b: OrthoSeg): boolean {
  if (a.vertical !== b.vertical) return false
  const pitch = UPGRADE_WIRE_PITCH - 0.5
  if (a.vertical) {
    if (Math.abs(a.x1 - b.x1) >= pitch) return false
    return (
      Math.min(Math.max(a.y1, a.y2), Math.max(b.y1, b.y2)) -
        Math.max(Math.min(a.y1, a.y2), Math.min(b.y1, b.y2)) >=
      10
    )
  }
  if (Math.abs(a.y1 - b.y1) >= pitch) return false
  return (
    Math.min(Math.max(a.x1, a.x2), Math.max(b.x1, b.x2)) -
      Math.max(Math.min(a.x1, a.x2), Math.min(b.x1, b.x2)) >=
    10
  )
}

function countPairConflicts(a: PathPoint[], b: PathPoint[]): { crosses: number; overlaps: number } {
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

function routeConflictScore(candidate: PathPoint[], others: RoutePlan[]): number {
  let score = 0
  for (const other of others) {
    const { crosses, overlaps } = countPairConflicts(candidate, other.points)
    score += crosses * 100 + overlaps * 250
  }
  return score
}

function corridorBand(wireY: number): { min: number; max: number } {
  return {
    min: wireY - UPGRADE_WIRE_CORRIDOR / 2 + 8,
    max: wireY + UPGRADE_WIRE_CORRIDOR / 2 - 8,
  }
}

function pickTrackY(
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

function trunkConflictsReservation(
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

function pathLength(points: PathPoint[]): number {
  let length = 0
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1]!
    const b = points[index]!
    length += Math.hypot(a.x - b.x, a.y - b.y)
  }
  return length
}

function routeInterval(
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

function zBendPenalty(channelX: number, interval: { left: number; right: number }): number {
  // Channel outside the source/target span forces an avoidable Z and extra crossings.
  if (channelX < interval.left - 1 || channelX > interval.right + 1) {
    const overshoot =
      channelX < interval.left ? interval.left - channelX : channelX - interval.right
    return 800 + overshoot * 2
  }
  return 0
}

function cardEdgePenalty(channelX: number, nodes: UpgradeGraphNode[]): number {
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

function buildRoutePointsForChannel(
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

function commitHorizontalUsage(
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

function rankChannelCandidates(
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

function ensureVerticalEntry(points: PathPoint[], edge: UpgradeGraphEdge): PathPoint[] {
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

function trunkSpan(points: PathPoint[]): TrunkReservation | null {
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

function removeStaircaseJogs(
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
function separateParallelOverlaps(routes: RoutePlan[], layout: UpgradeGraphLayout): void {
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
