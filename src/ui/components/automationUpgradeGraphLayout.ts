import {
  AUTOMATION_UNLOCKS,
  getUnlockDef,
  type AutomationUnlockId,
} from '@/domain/automationUnlockCatalog'

export const UPGRADE_NODES_PER_ROW = 3
export const UPGRADE_NODE_WIDTH = 184
export const UPGRADE_NODE_HEIGHT = 138
export const UPGRADE_SUB_ROW_GAP = 44
/** Empty band below a depth level where connectors run (no cards). */
export const UPGRADE_WIRE_CORRIDOR = 104
/** Gap between arrow tip and target card top edge. */
export const UPGRADE_ARROW_GAP = 2
/** Marker triangle length in user units (must match SVG marker tip). */
export const UPGRADE_ARROW_LENGTH = 8
/** Parallel track spacing for bus / channel separation (PCB-style). */
export const UPGRADE_WIRE_PITCH = 8
/** Final vertical stub length above the card before the arrow tip. */
export const UPGRADE_ENTRY_STUB = 18
/** Inset of first/last ports from card sides. */
export const UPGRADE_PORT_INSET = 28

const H_GAP = 48
const PADDING = 40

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

/**
 * Sugiyama-style layer sweeps (barycenter) with several random seeds.
 * Graph is tiny, so we can afford exhaustive-ish search for a low-crossing order.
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

  // A few curated roots that keep popular fan-outs near the middle.
  const curated = ['auto-core'] as AutomationUnlockId[]
  const rest = byLayer
    .get(0)!
    .filter((id) => id !== 'auto-core')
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

    const score = countAllCrossings(orders, layers, parentsOf)
    if (score < bestScore) {
      bestScore = score
      best = orders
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

function occupiedNear(
  value: number,
  used: Iterable<number>,
  pitch: number = UPGRADE_WIRE_PITCH - 0.5,
): boolean {
  for (const other of used) {
    if (Math.abs(other - value) < pitch) return true
  }
  return false
}

type RoutePlan = {
  edgeIndex: number
  points: PathPoint[]
  horizontalYs: number[]
  verticalXs: number[]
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
  used: Set<number>,
): number {
  const candidates: number[] = [baseY]
  for (let lane = 1; lane <= 6; lane += 1) {
    candidates.push(baseY + lane * UPGRADE_WIRE_PITCH, baseY - lane * UPGRADE_WIRE_PITCH)
  }
  for (const y of candidates) {
    if (y < band.min || y > band.max) continue
    if (occupiedNear(y, used)) continue
    if (horizontalSegmentCrossesNode(y, fromX, toX, nodes, ignore)) continue
    return y
  }
  return clamp(baseY, band.min, band.max)
}

function nearestFreeGutter(
  preferredX: number,
  y1: number,
  y2: number,
  gutters: number[],
  nodes: UpgradeGraphNode[],
  ignore: ReadonlySet<AutomationUnlockId>,
  usedTrunks: Set<number>,
): number {
  const ranked = [...gutters].sort(
    (a, b) => Math.abs(a - preferredX) - Math.abs(b - preferredX) || a - b,
  )
  for (const x of ranked) {
    if (occupiedNear(x, usedTrunks)) continue
    if (verticalSegmentCrossesNode(x, y1, y2, nodes, ignore)) continue
    return x
  }
  for (const x of ranked) {
    if (verticalSegmentCrossesNode(x, y1, y2, nodes, ignore)) continue
    return x
  }
  return ranked[0] ?? preferredX
}

function pickEscapeY(
  source: UpgradeGraphNode,
  exitX: number,
  channelX: number,
  nodes: UpgradeGraphNode[],
  ignore: ReadonlySet<AutomationUnlockId>,
  used: Set<number>,
): number {
  const gapBottom = source.y + source.height + UPGRADE_SUB_ROW_GAP - 6
  const band = {
    min: source.y + source.height + 6,
    max: Math.max(source.y + source.height + 6, gapBottom),
  }
  return pickTrackY(
    source.y + source.height + UPGRADE_WIRE_PITCH,
    band,
    exitX,
    channelX,
    nodes,
    ignore,
    used,
  )
}

function buildInitialRoute(
  edge: UpgradeGraphEdge,
  edgeIndex: number,
  nodes: UpgradeGraphNode[],
  nodeById: Map<AutomationUnlockId, UpgradeGraphNode>,
  wireBelowLayer: Readonly<Record<number, number>>,
  gutters: number[],
  usedTrunks: Set<number>,
  usedHorizontal: Map<string, Set<number>>,
): RoutePlan {
  const ignore = new Set<AutomationUnlockId>([edge.from, edge.to])
  const tipY = edge.toY - UPGRADE_ARROW_GAP
  const stubTopY = tipY - UPGRADE_ENTRY_STUB
  const source = nodeById.get(edge.from)!
  const target = nodeById.get(edge.to)!

  const localApproachMax = stubTopY - 2
  const localApproachMin = Math.min(
    localApproachMax - UPGRADE_WIRE_PITCH,
    Math.max(target.y - UPGRADE_SUB_ROW_GAP + 8, stubTopY - UPGRADE_WIRE_PITCH * 4),
  )

  const escapeKey = `escape:${edge.from}`
  const approachKey = `approach:${edge.to}`
  const escapeUsed = usedHorizontal.get(escapeKey) ?? new Set<number>()
  const approachUsed = usedHorizontal.get(approachKey) ?? new Set<number>()

  // Direct vertical only when the whole drop stays in free space (no intermediate cards).
  if (
    Math.abs(edge.exitX - edge.entryX) < 0.5 &&
    !verticalSegmentCrossesNode(edge.exitX, edge.fromY, tipY, nodes, ignore) &&
    !occupiedNear(edge.exitX, usedTrunks)
  ) {
    usedTrunks.add(edge.exitX)
    return {
      edgeIndex,
      points: simplifyPoints([
        { x: edge.exitX, y: edge.fromY },
        { x: edge.exitX, y: tipY },
      ]),
      horizontalYs: [],
      verticalXs: [edge.exitX],
    }
  }

  const approachY = pickTrackY(
    stubTopY - UPGRADE_WIRE_PITCH,
    { min: localApproachMin, max: localApproachMax },
    edge.entryX,
    edge.entryX,
    nodes,
    ignore,
    approachUsed,
  )

  // Escape sideways into a gutter immediately below the source card, then run the trunk
  // only through gutters so lower sub-rows / deeper layers are never pierced.
  const channelX = nearestFreeGutter(
    (edge.exitX + edge.entryX) / 2,
    source.y + source.height,
    approachY,
    gutters,
    nodes,
    ignore,
    usedTrunks,
  )

  const canDropStraightToCorridor = !verticalSegmentCrossesNode(
    edge.exitX,
    edge.fromY,
    wireBelowLayer[edge.fromLayer]!,
    nodes,
    ignore,
  )

  let points: PathPoint[]
  if (canDropStraightToCorridor) {
    const leaveBand = corridorBand(wireBelowLayer[edge.fromLayer]!)
    const leaveKey = `leave:${edge.fromLayer}`
    const leaveUsed = usedHorizontal.get(leaveKey) ?? new Set<number>()
    const leaveY = pickTrackY(
      wireBelowLayer[edge.fromLayer]!,
      leaveBand,
      edge.exitX,
      channelX,
      nodes,
      ignore,
      leaveUsed,
    )
    leaveUsed.add(leaveY)
    usedHorizontal.set(leaveKey, leaveUsed)
    points = [
      { x: edge.exitX, y: edge.fromY },
      { x: edge.exitX, y: leaveY },
      { x: channelX, y: leaveY },
      { x: channelX, y: approachY },
      { x: edge.entryX, y: approachY },
      { x: edge.entryX, y: tipY },
    ]
  } else {
    const escapeY = pickEscapeY(source, edge.exitX, channelX, nodes, ignore, escapeUsed)
    escapeUsed.add(escapeY)
    usedHorizontal.set(escapeKey, escapeUsed)
    points = [
      { x: edge.exitX, y: edge.fromY },
      { x: edge.exitX, y: escapeY },
      { x: channelX, y: escapeY },
      { x: channelX, y: approachY },
      { x: edge.entryX, y: approachY },
      { x: edge.entryX, y: tipY },
    ]
  }

  // Re-validate trunk after escape Y is known; nudge to another gutter if needed.
  const trunkFromY = points[2]?.y ?? edge.fromY
  if (verticalSegmentCrossesNode(channelX, trunkFromY, approachY, nodes, ignore)) {
    const safer = nearestFreeGutter(
      channelX,
      trunkFromY,
      approachY,
      gutters,
      nodes,
      ignore,
      usedTrunks,
    )
    points = points.map((point, index) =>
      index >= 2 && index <= 3 ? { ...point, x: safer } : point,
    )
    usedTrunks.add(safer)
  } else {
    usedTrunks.add(channelX)
  }

  approachUsed.add(approachY)
  usedHorizontal.set(approachKey, approachUsed)

  return {
    edgeIndex,
    points: simplifyPoints(points),
    horizontalYs: [approachY],
    verticalXs: [points[2]?.x ?? channelX],
  }
}

/**
 * Separates any remaining parallel overlaps by nudging later edges onto free lanes.
 */
function separateParallelOverlaps(routes: RoutePlan[], nodes: UpgradeGraphNode[]): void {
  const pitch = UPGRADE_WIRE_PITCH

  function segmentsOf(
    points: PathPoint[],
  ): Array<{ x1: number; y1: number; x2: number; y2: number }> {
    const segments = []
    for (let index = 1; index < points.length; index += 1) {
      const a = points[index - 1]!
      const b = points[index]!
      if (Math.hypot(a.x - b.x, a.y - b.y) < 3) continue
      segments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y })
    }
    return segments
  }

  function overlaps(
    a: { x1: number; y1: number; x2: number; y2: number },
    b: { x1: number; y1: number; x2: number; y2: number },
  ): boolean {
    const aVert = Math.abs(a.x1 - a.x2) < 0.5
    const bVert = Math.abs(b.x1 - b.x2) < 0.5
    if (aVert !== bVert) return false
    if (aVert) {
      if (Math.abs(a.x1 - b.x1) >= pitch - 0.5) return false
      const overlap =
        Math.min(Math.max(a.y1, a.y2), Math.max(b.y1, b.y2)) -
        Math.max(Math.min(a.y1, a.y2), Math.min(b.y1, b.y2))
      return overlap >= 10
    }
    if (Math.abs(a.y1 - b.y1) >= pitch - 0.5) return false
    const overlap =
      Math.min(Math.max(a.x1, a.x2), Math.max(b.x1, b.x2)) -
      Math.max(Math.min(a.x1, a.x2), Math.min(b.x1, b.x2))
    return overlap >= 10
  }

  for (let pass = 0; pass < 6; pass += 1) {
    let moved = false
    for (let i = 0; i < routes.length; i += 1) {
      for (let j = i + 1; j < routes.length; j += 1) {
        const routeA = routes[i]!
        const routeB = routes[j]!
        const segsA = segmentsOf(routeA.points)
        const segsB = segmentsOf(routeB.points)
        for (const segA of segsA) {
          for (const segB of segsB) {
            if (!overlaps(segA, segB)) continue
            const vertical = Math.abs(segB.x1 - segB.x2) < 0.5
            if (vertical) {
              const shift = (pass % 2 === 0 ? 1 : -1) * pitch
              const from = Math.min(segB.y1, segB.y2)
              const to = Math.max(segB.y1, segB.y2)
              const nextX = segB.x1 + shift
              if (verticalSegmentCrossesNode(nextX, from, to, nodes, new Set())) continue
              routeB.points = routeB.points.map((point) =>
                Math.abs(point.x - segB.x1) < 0.5 && point.y >= from - 0.5 && point.y <= to + 0.5
                  ? { ...point, x: nextX }
                  : point,
              )
              moved = true
            } else {
              const shift = (pass % 2 === 0 ? 1 : -1) * pitch
              const from = Math.min(segB.x1, segB.x2)
              const to = Math.max(segB.x1, segB.x2)
              const nextY = segB.y1 + shift
              if (horizontalSegmentCrossesNode(nextY, from, to, nodes, new Set())) continue
              routeB.points = routeB.points.map((point) =>
                Math.abs(point.y - segB.y1) < 0.5 && point.x >= from - 0.5 && point.x <= to + 0.5
                  ? { ...point, y: nextY }
                  : point,
              )
              moved = true
            }
          }
        }
      }
    }
    if (!moved) break
  }

  for (const route of routes) {
    route.points = simplifyPoints(route.points)
  }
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
    const blockHeight =
      rowCount > 0 ? rowCount * subRowStride - UPGRADE_SUB_ROW_GAP + UPGRADE_NODE_HEIGHT : 0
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

export function buildUpgradeEdgePaths(layout: UpgradeGraphLayout): string[] {
  const gutters = buildGutterChannels(layout.width, layout.nodes)
  const usedTrunks = new Set<number>()
  const usedHorizontal = new Map<string, Set<number>>()
  const nodeById = new Map(layout.nodes.map((node) => [node.id, node]))

  const routes = layout.edges.map((edge, edgeIndex) =>
    buildInitialRoute(
      edge,
      edgeIndex,
      layout.nodes,
      nodeById,
      layout.wireBelowLayer,
      gutters,
      usedTrunks,
      usedHorizontal,
    ),
  )

  separateParallelOverlaps(routes, layout.nodes)

  return routes.map((route, index) => {
    const edge = layout.edges[index]!
    const tipY = edge.toY - UPGRADE_ARROW_GAP
    const points = [...route.points]
    const last = points[points.length - 1]
    if (!last || Math.abs(last.x - edge.entryX) > 0.5 || Math.abs(last.y - tipY) > 0.5) {
      if (!last || Math.abs(last.x - edge.entryX) > 0.5) {
        points.push({ x: edge.entryX, y: last?.y ?? tipY - UPGRADE_ENTRY_STUB })
      }
      points.push({ x: edge.entryX, y: tipY })
    }

    // Guarantee vertical final approach of at least ENTRY_STUB.
    const ensured = simplifyPoints(points)
    const end = ensured[ensured.length - 1]!
    const prev = ensured[ensured.length - 2]
    if (!prev || Math.abs(prev.x - end.x) > 0.5 || end.y - prev.y < UPGRADE_ENTRY_STUB - 0.5) {
      const stubTop = tipY - UPGRADE_ENTRY_STUB
      if (prev && Math.abs(prev.x - edge.entryX) < 0.5) {
        ensured[ensured.length - 2] = { x: edge.entryX, y: Math.min(prev.y, stubTop) }
      } else {
        ensured.splice(ensured.length - 1, 0, { x: edge.entryX, y: stubTop })
      }
      ensured[ensured.length - 1] = { x: edge.entryX, y: tipY }
    }

    return pathToD(simplifyPoints(ensured))
  })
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
