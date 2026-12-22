import { CITY_MAP_HEIGHT, CITY_MAP_WIDTH } from './economy'
import { listAdjacentStreetIntersectionPairs } from './streetTileLayout'
import type { CityCellKind, CityLayoutVariant, CityMapState, MapPosition } from './types'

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

type CityZone = 'center' | 'mid' | 'outskirts'

const ZONE_PATCHES_PER_TYPE = 3

interface TerrainSample {
  isVoid: boolean
  r2: number
  parkOuter: number
}

interface TypedZoneAnchor {
  position: MapPosition
  zone: CityZone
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

function buildZoneAnchors(
  landCells: MapPosition[],
  width: number,
  height: number,
): TypedZoneAnchor[] {
  const patchCount = ZONE_PATCHES_PER_TYPE * 3
  const positions = pickMaximinPositions(landCells, patchCount, width, height)
  const cycle: CityZone[] = ['center', 'mid', 'outskirts']
  return positions.map((position, index) => ({
    position,
    zone: cycle[index % cycle.length]!,
  }))
}

function nearestZoneAt(
  position: MapPosition,
  anchors: TypedZoneAnchor[],
  generationSeed: number,
): CityZone {
  const borderJitter = (cellNoise(generationSeed, position.x, position.y) % 80) * 0.02
  let best = anchors[0]!
  let bestScore = Infinity
  for (const anchor of anchors) {
    const score = mapDistanceBetween(position, anchor.position) + borderJitter
    if (score < bestScore) {
      bestScore = score
      best = anchor
    }
  }
  return best.zone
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

function isStreetInZone(x: number, y: number, zone: CityZone, generationSeed: number): boolean {
  const n = cellNoise(generationSeed, x, y)
  if (zone === 'center') {
    return x % 3 === 0 || y % 3 === 1 || y % 3 === 2
  }
  if (zone === 'mid') {
    return x % 4 === 0 || y % 3 === 1
  }
  const mainRoad = x % 5 === 0 || y % 4 === 2
  const path = n % 11 === 0 && (x + y) % 3 !== 0
  return mainRoad || path
}

function isParkInZone(
  x: number,
  y: number,
  zone: CityZone,
  generationSeed: number,
  r2: number,
  parkOuter: number,
): boolean {
  const n = cellNoise(generationSeed, x, y)
  if (zone === 'center') {
    return n % 29 === 0 && r2 > parkOuter * 0.55
  }
  if (zone === 'mid') {
    return r2 > parkOuter * 0.92 && (x * 3 + y * 5 + n) % 13 < 2
  }
  return r2 > parkOuter * 0.78 || n % 9 === 0 || ((x + y + n) % 17 === 0 && r2 > parkOuter * 0.5)
}

function isCommercialInZone(x: number, y: number, zone: CityZone, generationSeed: number): boolean {
  const n = cellNoise(generationSeed, x, y)
  if (zone === 'center') {
    const block = (x % 3 !== 0 && y % 3 !== 1) || (x % 3 === 1 && y % 3 === 0)
    return block && (x + y) % 3 !== 0 && n % 5 !== 0
  }
  if (zone === 'mid') {
    return (x % 4 === 2 || x % 4 === 3) && (y % 3 === 0 || y % 3 === 2) && (x + y) % 4 !== 0
  }
  return (x % 5 === 2 || x % 5 === 3) && y % 4 === 0 && n % 4 !== 0 && (x + y) % 5 !== 1
}

function residentialKindForZone(zone: CityZone): CityCellKind {
  if (zone === 'center') {
    return 'residential_high'
  }
  if (zone === 'mid') {
    return 'residential_mid'
  }
  return 'residential_low'
}

export function buildDefaultCityCells(
  width = CITY_MAP_WIDTH,
  height = CITY_MAP_HEIGHT,
  variant: CityLayoutVariant = 'classic',
  generationSeed = 0,
): CityCellKind[] {
  const landCells: MapPosition[] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const terrain = sampleTerrain(x, y, width, height, variant, generationSeed)
      if (!terrain.isVoid) {
        landCells.push({ x, y })
      }
    }
  }

  const zoneAnchors = buildZoneAnchors(landCells, width, height)
  const cells: CityCellKind[] = []

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      cells.push(classifyCityCell(x, y, width, height, variant, generationSeed, zoneAnchors))
    }
  }
  return separateAdjacentStreetIntersections(
    cells,
    width,
    height,
    variant,
    generationSeed,
    zoneAnchors,
  )
}

function classifyCityCellWithoutStreet(
  x: number,
  y: number,
  width: number,
  height: number,
  variant: CityLayoutVariant,
  generationSeed: number,
  zoneAnchors: TypedZoneAnchor[],
): CityCellKind {
  const terrain = sampleTerrain(x, y, width, height, variant, generationSeed)
  if (terrain.isVoid) {
    return 'void'
  }

  const zone = nearestZoneAt({ x, y }, zoneAnchors, generationSeed)

  if (isParkInZone(x, y, zone, generationSeed, terrain.r2, terrain.parkOuter)) {
    return 'park'
  }
  if (isCommercialInZone(x, y, zone, generationSeed)) {
    return 'commercial'
  }

  return residentialKindForZone(zone)
}

function streetNeighborCountAt(
  cells: readonly CityCellKind[],
  width: number,
  height: number,
  x: number,
  y: number,
): number {
  let count = 0
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const) {
    const nx = x + dx
    const ny = y + dy
    if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
      continue
    }
    if (cells[ny * width + nx] === 'street') {
      count += 1
    }
  }
  return count
}

function pickStreetIntersectionToRelieve(
  cells: readonly CityCellKind[],
  width: number,
  height: number,
  a: MapPosition,
  b: MapPosition,
  generationSeed: number,
): MapPosition {
  const score = (p: MapPosition): [number, number, number] => {
    const neighbors = streetNeighborCountAt(cells, width, height, p.x, p.y)
    const noise = cellNoise(generationSeed, p.x, p.y)
    return [neighbors, noise, p.x * 1000 + p.y]
  }
  const sa = score(a)
  const sb = score(b)
  if (sa[0] !== sb[0]) {
    return sa[0] < sb[0] ? a : b
  }
  if (sa[1] !== sb[1]) {
    return sa[1] > sb[1] ? a : b
  }
  return sa[2] > sb[2] ? a : b
}

/** Turns selected streets into buildings/parks so crossroad tiles are never edge-neighbors. */
function separateAdjacentStreetIntersections(
  cells: CityCellKind[],
  width: number,
  height: number,
  variant: CityLayoutVariant,
  generationSeed: number,
  zoneAnchors: TypedZoneAnchor[],
): CityCellKind[] {
  const layout = [...cells]
  const maxPasses = width * height * 6

  for (let pass = 0; pass < maxPasses; pass += 1) {
    const pairs = listAdjacentStreetIntersectionPairs(layout, width, height)
    if (pairs.length === 0) {
      return layout
    }

    const [a, b] = pairs[0]!
    const victim = pickStreetIntersectionToRelieve(layout, width, height, a, b, generationSeed)
    const index = victim.y * width + victim.x
    layout[index] = classifyCityCellWithoutStreet(
      victim.x,
      victim.y,
      width,
      height,
      variant,
      generationSeed,
      zoneAnchors,
    )
  }

  return layout
}

function classifyCityCell(
  x: number,
  y: number,
  width: number,
  height: number,
  variant: CityLayoutVariant,
  generationSeed: number,
  zoneAnchors: TypedZoneAnchor[],
): CityCellKind {
  const terrain = sampleTerrain(x, y, width, height, variant, generationSeed)
  if (terrain.isVoid) {
    return 'void'
  }

  const zone = nearestZoneAt({ x, y }, zoneAnchors, generationSeed)

  if (isParkInZone(x, y, zone, generationSeed, terrain.r2, terrain.parkOuter)) {
    return 'park'
  }
  if (isStreetInZone(x, y, zone, generationSeed)) {
    return 'street'
  }
  if (isCommercialInZone(x, y, zone, generationSeed)) {
    return 'commercial'
  }

  return residentialKindForZone(zone)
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

/** Default lark stall: street/park on the outskirts, next to low-density housing. */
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
  const pool = nearLow.length > 0 ? nearLow : candidates
  const ranked = [...pool].sort((a, b) => outskirtsScore(b) - outskirtsScore(a))
  return ranked[0] ? { ...ranked[0] } : null
}

export interface CityDistrictLabel {
  label: string
  position: MapPosition
}

/** Centroid of each residential cluster for map labels. */
export function listCityDistrictLabels(cityMap: CityMapState): CityDistrictLabel[] {
  const groups: Array<{ kind: CityCellKind; label: string }> = [
    { kind: 'residential_high', label: 'Центр' },
    { kind: 'residential_mid', label: 'Спальный пояс' },
    { kind: 'residential_low', label: 'Окраины' },
  ]
  const out: CityDistrictLabel[] = []
  for (const group of groups) {
    const cells = listCellsOfKind(cityMap, group.kind)
    if (cells.length === 0) continue
    let sx = 0
    let sy = 0
    for (const c of cells) {
      sx += c.x
      sy += c.y
    }
    out.push({
      label: group.label,
      position: {
        x: Math.round(sx / cells.length),
        y: Math.round(sy / cells.length),
      },
    })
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
