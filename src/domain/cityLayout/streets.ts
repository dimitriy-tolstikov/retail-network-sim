import type { CityDistrict, MapPosition } from '../types'
import { STREET_STEP } from './constants'
import { cellNoise } from './noise'

function snapEven(value: number): number {
  return value - (((value % 2) + 2) % 2)
}

/** Even lattice lines at `origin` modulo `step` inside [min, max]. */
function latticeLines(origin: number, min: number, max: number, step: number): number[] {
  const out: number[] = []
  const offset = (((origin - min) % step) + step) % step
  for (let value = min + offset; value <= max; value += step) {
    out.push(value)
  }
  return out
}

function drawStreetSegment(streets: boolean[][], from: MapPosition, to: MapPosition): void {
  const stepX = Math.sign(to.x - from.x)
  const stepY = Math.sign(to.y - from.y)
  let { x, y } = from
  streets[y]![x] = true
  while (x !== to.x || y !== to.y) {
    x += stepX
    y += stepY
    streets[y]![x] = true
  }
}

function drawManhattanStreet(
  streets: boolean[][],
  from: MapPosition,
  to: MapPosition,
  horizontalFirst: boolean,
): void {
  const turn = horizontalFirst ? { x: to.x, y: from.y } : { x: from.x, y: to.y }
  drawStreetSegment(streets, from, turn)
  drawStreetSegment(streets, turn, to)
}

function streetComponents(streets: boolean[][], width: number, height: number): MapPosition[][] {
  const seen = new Set<string>()
  const components: MapPosition[][] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!streets[y]![x] || seen.has(`${x},${y}`)) continue
      const component: MapPosition[] = []
      const stack: MapPosition[] = [{ x, y }]
      seen.add(`${x},${y}`)
      while (stack.length > 0) {
        const pos = stack.pop()!
        component.push(pos)
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const nx = pos.x + dx
          const ny = pos.y + dy
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
          if (!streets[ny]![nx] || seen.has(`${nx},${ny}`)) continue
          seen.add(`${nx},${ny}`)
          stack.push({ x: nx, y: ny })
        }
      }
      components.push(component)
    }
  }
  return components
}

/** Joins two street cells with a path that stays on even lattice lines. */
function carveLatticePath(streets: boolean[][], from: MapPosition, to: MapPosition): void {
  const fx = snapEven(from.x)
  const fy = snapEven(from.y)
  const tx = snapEven(to.x)
  const ty = snapEven(to.y)
  drawStreetSegment(streets, from, { x: fx, y: from.y })
  drawStreetSegment(streets, { x: fx, y: from.y }, { x: fx, y: fy })
  drawStreetSegment(streets, { x: fx, y: fy }, { x: tx, y: fy })
  drawStreetSegment(streets, { x: tx, y: fy }, { x: tx, y: ty })
  drawStreetSegment(streets, { x: tx, y: ty }, to)
}

/** Safety net: every street ends up in one component (the arterial network). */
function connectStreetComponents(streets: boolean[][], width: number, height: number): void {
  for (let guard = 0; guard < width * height; guard += 1) {
    const components = streetComponents(streets, width, height)
    if (components.length <= 1) return
    components.sort((a, b) => b.length - a.length)
    const main = components[0]!
    const other = components[1]!
    let best: { from: MapPosition; to: MapPosition; dist: number } | null = null
    for (const from of other) {
      for (const to of main) {
        const dist = Math.abs(from.x - to.x) + Math.abs(from.y - to.y)
        if (!best || dist < best.dist) best = { from, to, dist }
      }
    }
    if (!best) return
    carveLatticePath(streets, best.from, best.to)
  }
}

/**
 * One arterial tree through every district anchor plus a local grid per
 * district. Everything lives on even lattice lines, so intersections are at
 * even/even cells and can never share an edge; each district grid crosses its
 * anchor node, which the arterial tree reaches → a single street component.
 */
export function buildStreetNetwork(
  width: number,
  height: number,
  districts: Array<CityDistrict & { anchor: MapPosition }>,
  owner: number[][],
  generationSeed: number,
): boolean[][] {
  const streets: boolean[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => false),
  )
  const nodes = districts.map((district) => ({
    x: snapEven(district.anchor.x),
    y: snapEven(district.anchor.y),
  }))

  const connected = new Set<number>([0])
  while (connected.size < nodes.length) {
    let best: { a: number; b: number; dist: number } | null = null
    for (const a of connected) {
      for (let b = 0; b < nodes.length; b += 1) {
        if (connected.has(b)) continue
        const dist = Math.abs(nodes[a]!.x - nodes[b]!.x) + Math.abs(nodes[a]!.y - nodes[b]!.y)
        if (!best || dist < best.dist) best = { a, b, dist }
      }
    }
    if (!best) break
    connected.add(best.b)
    const from = nodes[best.a]!
    const to = nodes[best.b]!
    const horizontalFirst = cellNoise(generationSeed, from.x, from.y) % 2 === 0
    drawManhattanStreet(streets, from, to, horizontalFirst)
  }

  districts.forEach((_district, index) => {
    const node = nodes[index]!
    let minX = width
    let maxX = -1
    let minY = height
    let maxY = -1
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (owner[y]![x] !== index) continue
        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)
      }
    }
    if (maxX < 0) return
    // Draw each lattice line only over the district's own runs.
    for (const y of latticeLines(node.y, minY, maxY, STREET_STEP)) {
      let runStart = -1
      for (let x = minX; x <= maxX + 1; x += 1) {
        const inside = x <= maxX && owner[y]?.[x] === index
        if (inside && runStart < 0) runStart = x
        if (!inside && runStart >= 0) {
          for (let rx = runStart; rx < x; rx += 1) streets[y]![rx] = true
          runStart = -1
        }
      }
    }
    for (const x of latticeLines(node.x, minX, maxX, STREET_STEP)) {
      let runStart = -1
      for (let y = minY; y <= maxY + 1; y += 1) {
        const inside = y <= maxY && owner[y]?.[x] === index
        if (inside && runStart < 0) runStart = y
        if (!inside && runStart >= 0) {
          for (let ry = runStart; ry < y; ry += 1) streets[ry]![x] = true
          runStart = -1
        }
      }
    }
  })

  connectStreetComponents(streets, width, height)
  return streets
}
