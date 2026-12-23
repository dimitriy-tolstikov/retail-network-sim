import type { CityCellKind, CityDistrictZone } from '../types'
import { LAND_CELLS_PER_COMMERCIAL, MAX_COMMERCIAL, MIN_COMMERCIAL } from './constants'
import { residentialKindForZone } from './districts'
import { cellNoise } from './noise'

export function hasStreetNeighbor(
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

export function classifyDistrictCell(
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
export function commercialSlotCount(landCells: number): number {
  return Math.min(
    MAX_COMMERCIAL,
    Math.max(MIN_COMMERCIAL, Math.round(landCells / LAND_CELLS_PER_COMMERCIAL)),
  )
}
