import type { CityDistrictZone, CityMapState, MapPosition } from '../types'
import { mapDistanceBetween } from './positions'
import { adjacentPositions, getCityCellKind, listCellsOfKind } from './queries'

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
