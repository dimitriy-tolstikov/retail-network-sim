import type { CityCellKind, CityMapState, MapPosition } from '../types'
import { POPULATION_FACTOR } from './constants'
import { pickMaximinPositions } from './positions'

export function isRetailPlacementCell(kind: CityCellKind): boolean {
  return kind === 'commercial'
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

/** Orthogonal neighbors of a position that lie inside the map. */
export function adjacentPositions(pos: MapPosition, cityMap: CityMapState): MapPosition[] {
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
