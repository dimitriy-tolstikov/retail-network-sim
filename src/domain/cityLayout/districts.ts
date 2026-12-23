import type { CityCellKind, CityDistrict, CityDistrictZone, MapPosition } from '../types'
import { LAND_CELLS_PER_DISTRICT, MAX_DISTRICTS, MIN_DISTRICTS } from './constants'
import { mapDistanceBetween, pickMaximinPositions } from './positions'

export function residentialKindForZone(zone: CityDistrictZone): CityCellKind {
  if (zone === 'center') {
    return 'residential_high'
  }
  if (zone === 'mid') {
    return 'residential_mid'
  }
  return 'residential_low'
}

/** District anchors ranked by distance from the map center → center/mid/outskirts. */
export function buildDistricts(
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
export function districtOwnerGrid(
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
export function erodeDistrictBorders(owner: number[][], width: number, height: number): number[][] {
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
