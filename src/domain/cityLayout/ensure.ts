import { CITY_MAP_HEIGHT, CITY_MAP_WIDTH } from '../economy'
import type { CityMapState, MapPosition } from '../types'
import { buildDefaultCityCells } from './generate'
import { listCellsOfKind, pickDefaultCompetitorPositions } from './queries'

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
