import { CITY_MAP_HEIGHT, CITY_MAP_WIDTH } from './economy'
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

export function buildDefaultCityCells(
  width = CITY_MAP_WIDTH,
  height = CITY_MAP_HEIGHT,
  variant: CityLayoutVariant = 'classic',
): CityCellKind[] {
  const cells: CityCellKind[] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      cells.push(classifyCityCell(x, y, width, height, variant))
    }
  }
  return cells
}

function classifyCityCell(
  x: number,
  y: number,
  width: number,
  height: number,
  variant: CityLayoutVariant,
): CityCellKind {
  const cx = width / 2 - 0.5
  const cy = height / 2 - 0.5
  let dx = (x - cx) / (width * 0.4)
  let dy = (y - cy) / (height * 0.36)
  const shoreline =
    0.12 * Math.sin(x * 0.88 + 1.1) * Math.cos(y * 0.74 - 0.35) + 0.07 * Math.sin((x - y) * 0.42)

  let r2 = dx * dx + dy * dy + shoreline
  let voidThreshold = 1.06
  let parkOuter = 0.9
  let distCenterScale = 1
  let midRing = 0.76
  let highRing = 0.42

  if (variant === 'harbor') {
    dx += (x - width * 0.72) / (width * 0.55)
    r2 = dx * dx + dy * dy + shoreline * 0.85
    voidThreshold = 1.02
    parkOuter = 0.88
  } else if (variant === 'ring') {
    const ring = Math.abs(Math.sqrt(dx * dx + dy * dy) - 0.52)
    r2 = ring * ring * 1.35 + shoreline * 0.35
    voidThreshold = 1.12
    highRing = 0.28
    midRing = 0.62
  } else if (variant === 'plateau') {
    voidThreshold = 1.18
    distCenterScale = 0.88
    midRing = 0.82
    highRing = 0.34
  }

  if (r2 > voidThreshold) {
    return 'void'
  }
  if (r2 > parkOuter && (x * 3 + y * 5) % 11 < 2) {
    return 'park'
  }

  const mainAvenue = x % 4 === 0
  const crossStreet = y % 3 === 1
  if (mainAvenue || crossStreet) {
    return 'street'
  }

  const dist = Math.sqrt(dx * dx + dy * dy) * distCenterScale
  const cornerShop =
    (x % 4 === 2 || x % 4 === 3) && (y % 3 === 0 || y % 3 === 2) && (x + y + dist * 3) % 4 !== 0

  if (cornerShop) {
    return 'commercial'
  }

  if (dist < highRing) {
    return 'residential_high'
  }
  if (dist < midRing) {
    return 'residential_mid'
  }
  return 'residential_low'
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

/** Spread rivals on commercial corners for readable competitive map. */
export function pickDefaultCompetitorPositions(
  cityMap: CityMapState,
  count: number,
): MapPosition[] {
  const commercial = listCellsOfKind(cityMap, 'commercial')
  if (commercial.length === 0) {
    return []
  }
  const cx = cityMap.width / 2
  const cy = cityMap.height / 2
  const ranked = [...commercial].sort((a, b) => {
    const da = Math.atan2(a.y - cy, a.x - cx)
    const db = Math.atan2(b.y - cy, b.x - cx)
    return da - db
  })
  const picked: MapPosition[] = []
  for (const spot of ranked) {
    if (picked.length >= count) break
    if (picked.some((p) => p.x === spot.x && p.y === spot.y)) continue
    picked.push({ ...spot })
  }
  return picked
}

/** Farthest commercial cell from a set of anchors — stable helper for tests. */
/** Default lark stall spot: central street, not on a rival slot. */
export function pickDefaultStallPosition(
  cityMap: CityMapState,
  blocked: Iterable<MapPosition>,
): MapPosition | null {
  const blockedKeys = new Set([...blocked].map((p) => `${p.x},${p.y}`))
  const candidates = [...listCellsOfKind(cityMap, 'street'), ...listCellsOfKind(cityMap, 'park')]
  if (candidates.length === 0) {
    return null
  }
  const cx = cityMap.width / 2
  const cy = cityMap.height / 2
  const ranked = candidates
    .filter((p) => !blockedKeys.has(`${p.x},${p.y}`))
    .sort((a, b) => {
      const da = (a.x - cx) ** 2 + (a.y - cy) ** 2
      const db = (b.x - cx) ** 2 + (b.y - cy) ** 2
      return da - db
    })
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
  const commercial = listCellsOfKind(layoutMap, 'commercial')

  const competitors = cityMap.competitors.map((rival, index) => {
    const slot = commercial[index % commercial.length]
    if (!slot) {
      return rival
    }
    return { ...rival, position: { ...slot } }
  })

  return { ...layoutMap, competitors }
}
