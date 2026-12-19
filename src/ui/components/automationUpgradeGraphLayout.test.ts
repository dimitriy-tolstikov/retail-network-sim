import { describe, expect, it } from 'vitest'
import {
  buildUpgradeEdgePaths,
  edgePathD,
  layoutPurchasableUnlockGraph,
  UPGRADE_ARROW_GAP,
  UPGRADE_ENTRY_STUB,
  UPGRADE_NODE_HEIGHT,
  UPGRADE_NODES_PER_ROW,
  UPGRADE_WIRE_CORRIDOR,
  UPGRADE_WIRE_PITCH,
  type UpgradeGraphNode,
} from './automationUpgradeGraphLayout'

function parsePathPoints(d: string): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = []
  const token = /[ML]\s*([-\d.]+)\s+([-\d.]+)/g
  for (const match of d.matchAll(token)) {
    points.push({ x: Number(match[1]), y: Number(match[2]) })
  }
  return points
}

/** True if an open segment crosses a node's interior (endpoint touches on the border are ok). */
function segmentCrossesNodeInterior(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  node: UpgradeGraphNode,
): boolean {
  const tol = 1
  const left = node.x + tol
  const right = node.x + node.width - tol
  const top = node.y + tol
  const bottom = node.y + node.height - tol
  if (right <= left || bottom <= top) return false

  if (Math.abs(x1 - x2) < 0.5) {
    const x = x1
    if (x <= left || x >= right) return false
    const yMin = Math.min(y1, y2)
    const yMax = Math.max(y1, y2)
    return yMax > top && yMin < bottom
  }

  if (Math.abs(y1 - y2) < 0.5) {
    const y = y1
    if (y <= top || y >= bottom) return false
    const xMin = Math.min(x1, x2)
    const xMax = Math.max(x1, x2)
    return xMax > left && xMin < right
  }

  return false
}

function segmentsOverlapParallel(
  a: { x1: number; y1: number; x2: number; y2: number },
  b: { x1: number; y1: number; x2: number; y2: number },
): boolean {
  const aVertical = Math.abs(a.x1 - a.x2) < 0.5
  const bVertical = Math.abs(b.x1 - b.x2) < 0.5
  if (aVertical !== bVertical) return false

  const minOverlap = 12
  if (aVertical) {
    if (Math.abs(a.x1 - b.x1) >= UPGRADE_WIRE_PITCH - 0.5) return false
    const aMin = Math.min(a.y1, a.y2)
    const aMax = Math.max(a.y1, a.y2)
    const bMin = Math.min(b.y1, b.y2)
    const bMax = Math.max(b.y1, b.y2)
    return Math.min(aMax, bMax) - Math.max(aMin, bMin) >= minOverlap
  }

  if (Math.abs(a.y1 - b.y1) >= UPGRADE_WIRE_PITCH - 0.5) return false
  const aMin = Math.min(a.x1, a.x2)
  const aMax = Math.max(a.x1, a.x2)
  const bMin = Math.min(b.x1, b.x2)
  const bMax = Math.max(b.x1, b.x2)
  return Math.min(aMax, bMax) - Math.max(aMin, bMin) >= minOverlap
}

describe('layoutPurchasableUnlockGraph', () => {
  it('places roots in layer 0 and dependents in deeper layers', () => {
    const { nodes } = layoutPurchasableUnlockGraph()
    const byId = new Map(nodes.map((node) => [node.id, node]))

    expect(byId.get('onec-core')?.layer).toBe(0)
    expect(byId.get('mem-rules-5')!.y).toBeGreaterThan(byId.get('onec-core')!.y)
    expect(byId.get('mem-rules-10')!.y).toBeGreaterThan(byId.get('mem-rules-5')!.y)
  })

  it('draws edges only between purchasable prerequisites', () => {
    const { edges } = layoutPurchasableUnlockGraph()
    const edgeKeys = new Set(edges.map((edge) => `${edge.from}->${edge.to}`))

    expect(edgeKeys.has('onec-core->mem-rules-5')).toBe(true)
    expect(edgeKeys.has('onec-core->act-fill-to')).toBe(true)
    expect(edgeKeys.has('scope-stall-five->cond-days-cover')).toBe(true)
    expect(edgeKeys.has('demand-analytics->scope-full-catalog')).toBe(true)
    expect(edgeKeys.has('cond-threshold->onec-core')).toBe(false)
  })

  it('puts at most two nodes on each visual row', () => {
    const { nodes } = layoutPurchasableUnlockGraph()
    const countByY = new Map<number, number>()
    for (const node of nodes) {
      countByY.set(node.y, (countByY.get(node.y) ?? 0) + 1)
    }
    for (const count of countByY.values()) {
      expect(count).toBeLessThanOrEqual(UPGRADE_NODES_PER_ROW)
    }
  })

  it('routes connector corridors below each depth band', () => {
    const layout = layoutPurchasableUnlockGraph()
    const byId = new Map(layout.nodes.map((node) => [node.id, node]))
    const core = byId.get('onec-core')!
    const slot2 = byId.get('mem-rules-5')!
    const wireY = layout.wireBelowLayer[core.layer]!

    expect(wireY).toBeGreaterThan(core.y + core.height)
    expect(wireY).toBeLessThan(slot2.y)
    expect(slot2.y - (core.y + core.height)).toBe(UPGRADE_WIRE_CORRIDOR)
  })

  it('does not reserve an extra node-height band between depth layers', () => {
    const { nodes } = layoutPurchasableUnlockGraph()
    const byId = new Map(nodes.map((node) => [node.id, node]))
    const core = byId.get('onec-core')!
    const mem5 = byId.get('mem-rules-5')!

    const gap = mem5.y - (core.y + core.height)
    expect(gap).toBeLessThan(UPGRADE_NODE_HEIGHT)
    expect(gap).toBe(UPGRADE_WIRE_CORRIDOR)
  })

  it('assigns positive coordinates to every node', () => {
    const { nodes, width, height } = layoutPurchasableUnlockGraph()
    for (const node of nodes) {
      expect(node.x).toBeGreaterThanOrEqual(0)
      expect(node.y).toBeGreaterThanOrEqual(0)
      expect(node.x + node.width).toBeLessThanOrEqual(width)
      expect(node.y + node.height).toBeLessThanOrEqual(height)
    }
  })

  it('uses only horizontal and vertical segments in every connector', () => {
    const layout = layoutPurchasableUnlockGraph()
    const paths = buildUpgradeEdgePaths(layout)
    const nonOrtho: string[] = []

    for (let index = 0; index < layout.edges.length; index += 1) {
      const edge = layout.edges[index]!
      const points = parsePathPoints(paths[index]!)
      for (let pointIndex = 1; pointIndex < points.length; pointIndex += 1) {
        const a = points[pointIndex - 1]!
        const b = points[pointIndex]!
        const horizontal = Math.abs(a.x - b.x) < 0.5
        const vertical = Math.abs(a.y - b.y) < 0.5
        if (!horizontal && !vertical) {
          nonOrtho.push(`${edge.from}->${edge.to}`)
        }
      }
    }

    expect(nonOrtho).toEqual([])
  })

  it('does not route connector segments through other node interiors', () => {
    const layout = layoutPurchasableUnlockGraph()
    const crossings: string[] = []
    const paths = buildUpgradeEdgePaths(layout)

    for (let index = 0; index < layout.edges.length; index += 1) {
      const edge = layout.edges[index]!
      const points = parsePathPoints(paths[index]!)
      for (let pointIndex = 1; pointIndex < points.length; pointIndex += 1) {
        const a = points[pointIndex - 1]!
        const b = points[pointIndex]!
        for (const node of layout.nodes) {
          if (node.id === edge.from || node.id === edge.to) continue
          if (segmentCrossesNodeInterior(a.x, a.y, b.x, b.y, node)) {
            crossings.push(`${edge.from}->${edge.to} crosses ${node.id}`)
          }
        }
      }
    }

    expect(crossings).toEqual([])
  })

  it('ends every connector with a vertical drop into a distinct entry port', () => {
    const layout = layoutPurchasableUnlockGraph()
    const byId = new Map(layout.nodes.map((node) => [node.id, node]))
    const paths = buildUpgradeEdgePaths(layout)
    const entryXsByTarget = new Map<string, number[]>()

    for (let index = 0; index < layout.edges.length; index += 1) {
      const edge = layout.edges[index]!
      const points = parsePathPoints(paths[index]!)
      expect(points.length).toBeGreaterThanOrEqual(2)
      const prev = points.at(-2)!
      const end = points.at(-1)!
      const target = byId.get(edge.to)!

      expect(end.x).toBeCloseTo(edge.entryX, 5)
      expect(end.x).toBeGreaterThanOrEqual(target.x)
      expect(end.x).toBeLessThanOrEqual(target.x + target.width)
      expect(end.y).toBeCloseTo(target.y - UPGRADE_ARROW_GAP, 5)
      expect(prev.x).toBeCloseTo(end.x, 5)
      expect(prev.y).toBeLessThan(end.y)
      expect(end.y - prev.y).toBeGreaterThanOrEqual(UPGRADE_ENTRY_STUB - 0.5)

      const list = entryXsByTarget.get(edge.to) ?? []
      list.push(edge.entryX)
      entryXsByTarget.set(edge.to, list)
    }

    for (const [targetId, xs] of entryXsByTarget) {
      if (xs.length < 2) continue
      const unique = new Set(xs.map((x) => x.toFixed(2)))
      expect(unique.size, targetId).toBe(xs.length)
    }
  })

  it('keeps overlapping connector runs on separate parallel tracks', () => {
    const layout = layoutPurchasableUnlockGraph()
    const paths = buildUpgradeEdgePaths(layout)
    const segments: Array<{
      pathIndex: number
      x1: number
      y1: number
      x2: number
      y2: number
    }> = []

    paths.forEach((d, pathIndex) => {
      const points = parsePathPoints(d)
      for (let index = 1; index < points.length; index += 1) {
        const a = points[index - 1]!
        const b = points[index]!
        if (Math.hypot(a.x - b.x, a.y - b.y) < 4) continue
        segments.push({
          pathIndex,
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
        })
      }
    })

    const overlaps: string[] = []
    for (let i = 0; i < segments.length; i += 1) {
      for (let j = i + 1; j < segments.length; j += 1) {
        const a = segments[i]!
        const b = segments[j]!
        if (a.pathIndex === b.pathIndex) continue
        if (segmentsOverlapParallel(a, b)) {
          overlaps.push(`${a.pathIndex}/${b.pathIndex}`)
        }
      }
    }

    expect(overlaps).toEqual([])
  })

  it('starts every connector from a distinct exit port on the source card', () => {
    const layout = layoutPurchasableUnlockGraph()
    const exitXsBySource = new Map<string, number[]>()
    for (const edge of layout.edges) {
      const list = exitXsBySource.get(edge.from) ?? []
      list.push(edge.exitX)
      exitXsBySource.set(edge.from, list)
    }
    for (const [sourceId, xs] of exitXsBySource) {
      if (xs.length < 2) continue
      const unique = new Set(xs.map((x) => x.toFixed(2)))
      expect(unique.size, sourceId).toBe(xs.length)
    }
  })

  it('exposes wire pitch used for parallel track separation', () => {
    expect(UPGRADE_WIRE_PITCH).toBeGreaterThanOrEqual(5)
    expect(edgePathD).toEqual(expect.any(Function))
  })

  it('reorders nodes so prerequisite chains stay compact horizontally', () => {
    const { nodes } = layoutPurchasableUnlockGraph()
    const byId = new Map(nodes.map((node) => [node.id, node]))
    const chains = [
      ['mem-rules-5', 'mem-rules-10', 'mem-rules-20'],
      ['act-fill-to', 'cond-pending', 'scope-stall-five', 'cond-days-cover', 'demand-analytics'],
      ['scope-full-catalog', 'tier-abc', 'budget-daily', 'scope-per-store', 'adapt-boost'],
    ] as const

    let span = 0
    for (const chain of chains) {
      for (let index = 1; index < chain.length; index += 1) {
        span += Math.abs(byId.get(chain[index])!.x - byId.get(chain[index - 1])!.x)
      }
    }

    // Naive title order scatters these chains; optimized order keeps them compact.
    expect(span).toBeLessThan(1600)
  })

  it('keeps orthogonal crossings modest by preferring uncrossed channels', () => {
    const layout = layoutPurchasableUnlockGraph()
    const paths = buildUpgradeEdgePaths(layout)

    function segments(
      d: string,
    ): Array<{ x1: number; y1: number; x2: number; y2: number; v: boolean }> {
      const points = parsePathPoints(d)
      const out = []
      for (let index = 1; index < points.length; index += 1) {
        const a = points[index - 1]!
        const b = points[index]!
        if (Math.hypot(a.x - b.x, a.y - b.y) < 4) continue
        out.push({
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          v: Math.abs(a.x - b.x) < 0.5,
        })
      }
      return out
    }

    let crosses = 0
    const all = paths.map(segments)
    for (let i = 0; i < all.length; i += 1) {
      for (let j = i + 1; j < all.length; j += 1) {
        for (const a of all[i]!) {
          for (const b of all[j]!) {
            if (a.v === b.v) continue
            const vertical = a.v ? a : b
            const horizontal = a.v ? b : a
            const x = vertical.x1
            const y = horizontal.y1
            const yMin = Math.min(vertical.y1, vertical.y2)
            const yMax = Math.max(vertical.y1, vertical.y2)
            const xMin = Math.min(horizontal.x1, horizontal.x2)
            const xMax = Math.max(horizontal.x1, horizontal.x2)
            if (x > xMin + 1 && x < xMax - 1 && y > yMin + 1 && y < yMax - 1) crosses += 1
          }
        }
      }
    }

    // Node reordering + channel routing should keep avoidable crosses rare.
    expect(crosses).toBeLessThanOrEqual(24)
  })

  it('avoids pointless Z-bends on adjacent-layer connectors', () => {
    const layout = layoutPurchasableUnlockGraph()
    const paths = buildUpgradeEdgePaths(layout)
    const byId = new Map(layout.nodes.map((node) => [node.id, node]))
    const avoidableZ: string[] = []

    for (let index = 0; index < layout.edges.length; index += 1) {
      const edge = layout.edges[index]!
      if (edge.toLayer > edge.fromLayer + 1) continue
      const source = byId.get(edge.from)!
      const target = byId.get(edge.to)!
      if (Math.abs(edge.exitX - edge.entryX) < UPGRADE_WIRE_PITCH) continue
      const points = parsePathPoints(paths[index]!)
      let trunkX = edge.exitX
      let bestLen = 0
      for (let pointIndex = 1; pointIndex < points.length; pointIndex += 1) {
        const a = points[pointIndex - 1]!
        const b = points[pointIndex]!
        if (Math.abs(a.x - b.x) >= 0.5) continue
        const len = Math.abs(a.y - b.y)
        if (
          len > bestLen &&
          Math.abs(a.x - edge.exitX) > 0.5 &&
          Math.abs(a.x - edge.entryX) > 0.5
        ) {
          bestLen = len
          trunkX = a.x
        }
      }
      if (bestLen < UPGRADE_ENTRY_STUB + 8) continue
      const left = Math.min(edge.exitX, edge.entryX, source.x - 24, target.x - 24)
      const right = Math.max(
        edge.exitX,
        edge.entryX,
        source.x + source.width + 24,
        target.x + target.width + 24,
      )
      if (trunkX < left - UPGRADE_WIRE_PITCH || trunkX > right + UPGRADE_WIRE_PITCH) {
        avoidableZ.push(`${edge.from}->${edge.to}`)
      }
    }

    expect(avoidableZ).toEqual([])
  })

  it('does not create pitch-wide staircase jogs when separating parallel trunks', () => {
    const layout = layoutPurchasableUnlockGraph()
    const paths = buildUpgradeEdgePaths(layout)
    const jogs: string[] = []

    for (let index = 0; index < layout.edges.length; index++) {
      const points = parsePathPoints(paths[index]!)
      for (let i = 1; i < points.length - 2; i += 1) {
        const a = points[i - 1]!
        const b = points[i]!
        const c = points[i + 1]!
        const d = points[i + 2]!
        const verticalA = Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) > UPGRADE_ENTRY_STUB
        const step = Math.abs(b.x - c.x) >= 0.5 && Math.abs(b.y - c.y) < 0.5
        const verticalB = Math.abs(c.x - d.x) < 0.5 && Math.abs(c.y - d.y) > UPGRADE_WIRE_PITCH
        if (!verticalA || !step || !verticalB) continue
        const stepWidth = Math.abs(b.x - c.x)
        if (stepWidth > UPGRADE_WIRE_PITCH * 3 + 0.5) continue
        jogs.push(`${layout.edges[index]!.from}->${layout.edges[index]!.to}`)
      }
    }

    expect(jogs).toEqual([])
  })
})
