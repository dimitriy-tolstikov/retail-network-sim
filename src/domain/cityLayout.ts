import { CITY_MAP_HEIGHT, CITY_MAP_WIDTH } from './economy'
import type {
  CityCellKind,
  CityDistrict,
  CityDistrictZone,
  CityLayoutVariant,
  CityMapState,
  MapPosition,
} from './types'

export type { CityCellKind } from './types'

const POPULATION_FACTOR: Record<CityCellKind, number> = {
  void: 0,
  street: 0.35,
  park: 0.25,
  residential_low: 0.72,
  residential_mid: 0.92,
  residential_high: 1.08,
  commercial: 1,
}

/** Human-readable district label for UI hints. */
export const CITY_CELL_LABELS: Record<CityCellKind, string> = {
  void: 'За городом',
  street: 'Улица',
  park: 'Парк',
  residential_low: 'Малоэтажный район',
  residential_mid: 'Спальный район',
  residential_high: 'Центр, плотная застройка',
  commercial: 'Торговое помещение в доме',
}

export function isRetailPlacementCell(kind: CityCellKind): boolean {
  return kind === 'commercial'
}

export const CITY_LAYOUT_VARIANTS: readonly CityLayoutVariant[] = [
  'classic',
  'harbor',
  'ring',
  'plateau',
]

const VARIANT_LABELS: Record<CityLayoutVariant, string> = {
  classic: 'Классический остров',
  harbor: 'Портовый берег',
  ring: 'Кольцевой центр',
  plateau: 'Спальный плато',
}

export function cityLayoutVariantLabel(variant: CityLayoutVariant): string {
  return VARIANT_LABELS[variant]
}

export function pickCityLayoutVariantFromSeed(seed: number): CityLayoutVariant {
  const index = Math.abs(seed) % CITY_LAYOUT_VARIANTS.length
  return CITY_LAYOUT_VARIANTS[index]!
}

function cellNoise(generationSeed: number, x: number, y: number): number {
  let h = (generationSeed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}

/** District patches per generated city (adaptive to the land area). */
const MIN_DISTRICTS = 3
const MAX_DISTRICTS = 6
const LAND_CELLS_PER_DISTRICT = 40
/** Shop-space budget: enough rivals and free slots on every preset. */
const MIN_COMMERCIAL = 8
const MAX_COMMERCIAL = 14
const LAND_CELLS_PER_COMMERCIAL = 12
/** Even lattice step of the road skeleton; keeps intersections from touching. */
const STREET_STEP = 6
/** Residential clusters smaller than this get no map label. */
const DISTRICT_LABEL_MIN_CELLS = 3
/** Minimum distance between district labels on the map. */
const DISTRICT_LABEL_MIN_DISTANCE = 5

interface TerrainSample {
  isVoid: boolean
  r2: number
  parkOuter: number
}

function mapDistanceBetween(a: MapPosition, b: MapPosition): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

/** Evenly spread picks on a candidate set (maximin), starting near map center. */
export function pickMaximinPositions(
  candidates: MapPosition[],
  count: number,
  width: number,
  height: number,
): MapPosition[] {
  if (candidates.length === 0 || count <= 0) {
    return []
  }
  const cx = width / 2
  const cy = height / 2
  const picked: MapPosition[] = []

  const seedSpot = [...candidates].sort((a, b) => {
    const da = (a.x - cx) ** 2 + (a.y - cy) ** 2
    const db = (b.x - cx) ** 2 + (b.y - cy) ** 2
    return da - db
  })[0]!
  picked.push({ ...seedSpot })

  while (picked.length < count) {
    let bestSpot: MapPosition | null = null
    let bestMinDist = -1
    for (const spot of candidates) {
      if (picked.some((p) => p.x === spot.x && p.y === spot.y)) {
        continue
      }
      const minDist = picked.reduce(
        (min, anchor) => Math.min(min, mapDistanceBetween(spot, anchor)),
        Infinity,
      )
      if (minDist > bestMinDist) {
        bestMinDist = minDist
        bestSpot = spot
      }
    }
    if (!bestSpot || bestMinDist <= 0) {
      break
    }
    picked.push({ ...bestSpot })
  }

  return picked
}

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

function sampleTerrain(
  x: number,
  y: number,
  width: number,
  height: number,
  variant: CityLayoutVariant,
  generationSeed: number,
): TerrainSample {
  const cx = width / 2 - 0.5
  const cy = height / 2 - 0.5
  let dx = (x - cx) / (width * 0.4)
  let dy = (y - cy) / (height * 0.36)
  const shoreline =
    0.12 * Math.sin(x * 0.88 + generationSeed * 0.01 + 1.1) * Math.cos(y * 0.74 - 0.35) +
    0.07 * Math.sin((x - y) * 0.42 + generationSeed * 0.002)

  let r2 = dx * dx + dy * dy + shoreline
  let voidThreshold = 1.06
  let parkOuter = 0.9

  if (variant === 'harbor') {
    dx += (x - width * 0.72) / (width * 0.55)
    r2 = dx * dx + dy * dy + shoreline * 0.85
    voidThreshold = 1.02
    parkOuter = 0.88
  } else if (variant === 'ring') {
    const ring = Math.abs(Math.sqrt(dx * dx + dy * dy) - 0.52)
    r2 = ring * ring * 1.35 + shoreline * 0.35
    voidThreshold = 1.12
  } else if (variant === 'plateau') {
    voidThreshold = 1.18
  }

  return { isVoid: r2 > voidThreshold, r2, parkOuter }
}

function residentialKindForZone(zone: CityDistrictZone): CityCellKind {
  if (zone === 'center') {
    return 'residential_high'
  }
  if (zone === 'mid') {
    return 'residential_mid'
  }
  return 'residential_low'
}

/** District anchors ranked by distance from the map center → center/mid/outskirts. */
function buildDistricts(
  landCells: MapPosition[],
  width: number,
  height: number,
): Array<CityDistrict & { anchor: MapPosition }> {
  const districtCount = Math.max(
    MIN_DISTRICTS,
    Math.min(MAX_DISTRICTS, Math.floor(landCells.length / LAND_CELLS_PER_DISTRICT)),
  )
  const anchors = pickMaximinPositions(landCells, districtCount, width, height)
  const center = { x: width / 2, y: height / 2 }
  const ranked = [...anchors].sort(
    (a, b) =>
      mapDistanceBetween(a, center) - mapDistanceBetween(b, center) || a.x - b.x || a.y - b.y,
  )
  return ranked.map((anchor, index) => {
    // Exactly one center (nearest to the map middle) and one outskirts core
    // (farthest); everything between is the sleeping belt.
    const zone: CityDistrictZone =
      index === 0 ? 'center' : index === ranked.length - 1 ? 'outskirts' : 'mid'
    return { position: { ...anchor }, anchor, zone }
  })
}

/** Nearest-anchor (Voronoi) district per land cell; -1 off the island. */
function districtOwnerGrid(
  width: number,
  height: number,
  districts: Array<CityDistrict & { anchor: MapPosition }>,
  isLand: (x: number, y: number) => boolean,
): number[][] {
  const grid: number[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => -1),
  )
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isLand(x, y)) continue
      let best = -1
      let bestDist = Infinity
      for (let index = 0; index < districts.length; index += 1) {
        const dist = mapDistanceBetween({ x, y }, districts[index]!.anchor)
        if (dist < bestDist) {
          bestDist = dist
          best = index
        }
      }
      grid[y]![x] = best
    }
  }
  return grid
}

/** Removes border cells so neighboring districts are split by a void gap. */
function erodeDistrictBorders(owner: number[][], width: number, height: number): number[][] {
  const out = owner.map((row) => [...row])
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = owner[y]![x]!
      if (index < 0) continue
      const touchesOther = (
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const
      ).some(([dx, dy]) => {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) return false
        const neighbor = owner[ny]![nx]!
        return neighbor >= 0 && neighbor !== index
      })
      if (touchesOther) out[y]![x] = -1
    }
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
function buildStreetNetwork(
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

function hasStreetNeighbor(
  streets: boolean[][],
  width: number,
  height: number,
  x: number,
  y: number,
): boolean {
  if (x > 0 && streets[y]![x - 1]) return true
  if (x + 1 < width && streets[y]![x + 1]) return true
  if (y > 0 && streets[y - 1]![x]) return true
  if (y + 1 < height && streets[y + 1]![x]) return true
  return false
}

function classifyDistrictCell(
  x: number,
  y: number,
  zone: CityDistrictZone,
  generationSeed: number,
): CityCellKind {
  const noise = cellNoise(generationSeed, x, y)
  if (noise % 11 === 0 || (zone === 'outskirts' && noise % 7 === 0)) {
    return 'park'
  }
  return residentialKindForZone(zone)
}

/** Commercial slots per city: dense enough to shop, sparse enough to cover it. */
function commercialSlotCount(landCells: number): number {
  return Math.min(
    MAX_COMMERCIAL,
    Math.max(MIN_COMMERCIAL, Math.round(landCells / LAND_CELLS_PER_COMMERCIAL)),
  )
}

export interface CityLayout {
  cells: CityCellKind[]
  /** District centers used for map labels and the default stall spot. */
  districts: CityDistrict[]
}

export function buildCityLayout(
  width = CITY_MAP_WIDTH,
  height = CITY_MAP_HEIGHT,
  variant: CityLayoutVariant = 'classic',
  generationSeed = 0,
): CityLayout {
  const isLand = (x: number, y: number): boolean =>
    !sampleTerrain(x, y, width, height, variant, generationSeed).isVoid

  const landCells: MapPosition[] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isLand(x, y)) landCells.push({ x, y })
    }
  }

  const districts = buildDistricts(landCells, width, height)
  const owner = erodeDistrictBorders(
    districtOwnerGrid(width, height, districts, isLand),
    width,
    height,
  )
  const streets = buildStreetNetwork(width, height, districts, owner, generationSeed)

  const cells: CityCellKind[] = []
  // Shop spaces are placed after the terrain pass: maximin over every
  // street-facing residential cell spreads them across the whole city
  // instead of letting noise cluster them in one district.
  const commercialCandidates: MapPosition[] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (streets[y]![x]) {
        cells.push('street')
        continue
      }
      const districtIndex = owner[y]![x]!
      if (districtIndex < 0 || !isLand(x, y)) {
        cells.push('void')
        continue
      }
      const kind = classifyDistrictCell(x, y, districts[districtIndex]!.zone, generationSeed)
      cells.push(kind)
      if (kind.startsWith('residential') && hasStreetNeighbor(streets, width, height, x, y)) {
        commercialCandidates.push({ x, y })
      }
    }
  }
  const builtLandCells = cells.reduce((count, kind) => (kind === 'void' ? count : count + 1), 0)
  for (const spot of pickMaximinPositions(
    commercialCandidates,
    commercialSlotCount(builtLandCells),
    width,
    height,
  )) {
    cells[spot.y * width + spot.x] = 'commercial'
  }
  return {
    cells,
    districts: districts.map((district) => ({
      position: district.position,
      zone: district.zone,
    })),
  }
}

export function buildDefaultCityCells(
  width = CITY_MAP_WIDTH,
  height = CITY_MAP_HEIGHT,
  variant: CityLayoutVariant = 'classic',
  generationSeed = 0,
): CityCellKind[] {
  return buildCityLayout(width, height, variant, generationSeed).cells
}

export function getCityCellKind(cityMap: CityMapState, position: MapPosition): CityCellKind {
  const { x, y } = position
  if (x < 0 || y < 0 || x >= cityMap.width || y >= cityMap.height) {
    return 'void'
  }
  const cells = cityMap.cells
  if (!cells || cells.length !== cityMap.width * cityMap.height) {
    return 'residential_mid'
  }
  return cells[y * cityMap.width + x] ?? 'void'
}

export function getPopulationDemandFactor(cityMap: CityMapState, position: MapPosition): number {
  const kind = getCityCellKind(cityMap, position)
  const base = POPULATION_FACTOR[kind]
  if (base <= 0) {
    return 0.55
  }
  return base
}

export function listCellsOfKind(cityMap: CityMapState, kind: CityCellKind): MapPosition[] {
  const out: MapPosition[] = []
  for (let y = 0; y < cityMap.height; y += 1) {
    for (let x = 0; x < cityMap.width; x += 1) {
      const pos = { x, y }
      if (getCityCellKind(cityMap, pos) === kind) {
        out.push(pos)
      }
    }
  }
  return out
}

/** Spread rivals on commercial cells with maximin spacing across the city. */
export function pickDefaultCompetitorPositions(
  cityMap: CityMapState,
  count: number,
): MapPosition[] {
  const commercial = listCellsOfKind(cityMap, 'commercial')
  return pickMaximinPositions(commercial, count, cityMap.width, cityMap.height)
}

function adjacentPositions(pos: MapPosition, cityMap: CityMapState): MapPosition[] {
  const deltas = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ]
  const out: MapPosition[] = []
  for (const d of deltas) {
    const n = { x: pos.x + d.x, y: pos.y + d.y }
    if (n.x >= 0 && n.y >= 0 && n.x < cityMap.width && n.y < cityMap.height) {
      out.push(n)
    }
  }
  return out
}

function touchesResidentialLow(cityMap: CityMapState, pos: MapPosition): boolean {
  return adjacentPositions(pos, cityMap).some(
    (n) => getCityCellKind(cityMap, n) === 'residential_low',
  )
}

/** Zone of the nearest stored district, if the map has district data. */
function nearestDistrictZone(cityMap: CityMapState, pos: MapPosition): CityDistrictZone | null {
  const districts = cityMap.districts
  if (!districts || districts.length === 0) return null
  let nearest = districts[0]!
  let best = Infinity
  for (const district of districts) {
    const dist = mapDistanceBetween(pos, district.position)
    if (dist < best) {
      best = dist
      nearest = district
    }
  }
  return nearest.zone
}

/** Default lark stall: street/park in an outskirts district, near low-rise housing. */
export function pickDefaultStallPosition(
  cityMap: CityMapState,
  blocked: Iterable<MapPosition>,
): MapPosition | null {
  const blockedKeys = new Set([...blocked].map((p) => `${p.x},${p.y}`))
  const candidates = [
    ...listCellsOfKind(cityMap, 'street'),
    ...listCellsOfKind(cityMap, 'park'),
  ].filter((p) => !blockedKeys.has(`${p.x},${p.y}`))
  if (candidates.length === 0) {
    return null
  }
  const cx = cityMap.width / 2
  const cy = cityMap.height / 2
  const outskirtsScore = (p: MapPosition): number => (p.x - cx) ** 2 + (p.y - cy) ** 2
  const nearLow = candidates.filter((p) => touchesResidentialLow(cityMap, p))
  const inOutskirts = nearLow.filter((p) => {
    const zone = nearestDistrictZone(cityMap, p)
    return zone == null || zone === 'outskirts'
  })
  const pool = inOutskirts.length > 0 ? inOutskirts : nearLow.length > 0 ? nearLow : candidates
  const ranked = [...pool].sort((a, b) => outskirtsScore(b) - outskirtsScore(a))
  return ranked[0] ? { ...ranked[0] } : null
}

export interface CityDistrictLabel {
  label: string
  position: MapPosition
}

/** Centroid of each residential cluster for map labels. */
/** Connected clusters of one cell kind (4-neighborhood). */
function clustersOfKind(cityMap: CityMapState, kind: CityCellKind): MapPosition[][] {
  const seen = new Set<string>()
  const clusters: MapPosition[][] = []
  for (let y = 0; y < cityMap.height; y += 1) {
    for (let x = 0; x < cityMap.width; x += 1) {
      if (getCityCellKind(cityMap, { x, y }) !== kind || seen.has(`${x},${y}`)) continue
      const cluster: MapPosition[] = []
      const stack: MapPosition[] = [{ x, y }]
      seen.add(`${x},${y}`)
      while (stack.length > 0) {
        const pos = stack.pop()!
        cluster.push(pos)
        for (const next of adjacentPositions(pos, cityMap)) {
          if (getCityCellKind(cityMap, next) !== kind) continue
          const key = `${next.x},${next.y}`
          if (seen.has(key)) continue
          seen.add(key)
          stack.push(next)
        }
      }
      clusters.push(cluster)
    }
  }
  return clusters
}

const DISTRICT_ZONE_LABELS: Record<CityDistrictZone, string> = {
  center: 'Центр',
  mid: 'Спальный пояс',
  outskirts: 'Окраины',
}

/**
 * District labels, never closer to each other than DISTRICT_LABEL_MIN_DISTANCE.
 * Uses stored district centers when the map has them; falls back to residential
 * clusters for legacy saves.
 */
export function listCityDistrictLabels(cityMap: CityMapState): CityDistrictLabel[] {
  const candidates: Array<CityDistrictLabel & { size: number }> = []
  if (cityMap.districts && cityMap.districts.length > 0) {
    for (const district of cityMap.districts) {
      candidates.push({
        label: DISTRICT_ZONE_LABELS[district.zone],
        position: { ...district.position },
        size: 1,
      })
    }
  } else {
    const groups: Array<{ kind: CityCellKind; label: string }> = [
      { kind: 'residential_high', label: 'Центр' },
      { kind: 'residential_mid', label: 'Спальный пояс' },
      { kind: 'residential_low', label: 'Окраины' },
    ]
    for (const group of groups) {
      for (const cluster of clustersOfKind(cityMap, group.kind)) {
        if (cluster.length < DISTRICT_LABEL_MIN_CELLS) continue
        let sx = 0
        let sy = 0
        for (const c of cluster) {
          sx += c.x
          sy += c.y
        }
        candidates.push({
          label: group.label,
          position: {
            x: Math.round(sx / cluster.length),
            y: Math.round(sy / cluster.length),
          },
          size: cluster.length,
        })
      }
    }
    candidates.sort((a, b) => b.size - a.size)
  }
  const out: CityDistrictLabel[] = []
  for (const candidate of candidates) {
    // One label per kind: repeated "Центр" badges read as a bug.
    if (out.some((label) => label.label === candidate.label)) continue
    const tooClose = out.some(
      (label) =>
        mapDistanceBetween(label.position, candidate.position) < DISTRICT_LABEL_MIN_DISTANCE,
    )
    if (!tooClose) {
      out.push({ label: candidate.label, position: candidate.position })
    }
  }
  return out
}

export function farthestCommercialFrom(
  cityMap: CityMapState,
  anchors: MapPosition[],
): MapPosition | null {
  const commercial = listCellsOfKind(cityMap, 'commercial')
  if (commercial.length === 0) {
    return null
  }
  let best = commercial[0]!
  let bestDist = -1
  for (const spot of commercial) {
    const d = anchors.reduce((min, a) => {
      const dx = spot.x - a.x
      const dy = spot.y - a.y
      return Math.min(min, Math.sqrt(dx * dx + dy * dy))
    }, Infinity)
    if (d > bestDist) {
      bestDist = d
      best = spot
    }
  }
  return { ...best }
}

export function ensureCityLayout(cityMap: CityMapState): CityMapState {
  const expected = cityMap.width * cityMap.height
  if (
    cityMap.cells &&
    cityMap.cells.length === expected &&
    cityMap.width === CITY_MAP_WIDTH &&
    cityMap.height === CITY_MAP_HEIGHT
  ) {
    return cityMap
  }

  const width = CITY_MAP_WIDTH
  const height = CITY_MAP_HEIGHT
  const variant = cityMap.layoutVariant ?? 'classic'
  const cells = buildDefaultCityCells(width, height, variant)
  const layoutMap: CityMapState = { ...cityMap, width, height, cells, layoutVariant: variant }
  const positions = pickDefaultCompetitorPositions(layoutMap, cityMap.competitors.length)

  const competitors = cityMap.competitors.map((rival, index) => {
    const slot = positions[index]
    if (!slot) {
      return rival
    }
    return { ...rival, position: { ...slot } }
  })

  return { ...layoutMap, competitors }
}
