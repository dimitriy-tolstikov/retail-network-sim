import { getCityCellKind, getCityMap, type CityMapState, type SimulationState } from '@/domain'
import type { CellOccupantKind } from '../cityMap/buildCityMapScene'
import type { CellOccupant } from '../cityMap/CityMapWorld'
import {
  isoBlockStyleForCell,
  type CommercialSlotVariant,
  type IsoBlockStyle,
} from '../cityMapIsoLayout'

/** Occupant of one cell with the domain objects the world needs to draw it. */
export function occupantFromGrid(
  grid: CellOccupantKind[][],
  x: number,
  y: number,
  state: SimulationState,
): CellOccupant {
  const kind = grid[y]?.[x]
  if (kind === 'player') {
    const store = state.stores.find((s) => s.position?.x === x && s.position?.y === y)
    if (store) return { kind: 'player', storeId: store.id, name: store.name }
  }
  if (kind === 'competitor') {
    const cityMap = getCityMap(state)
    const rival = cityMap.competitors.find((c) => c.position.x === x && c.position.y === y)
    if (rival) return { kind: 'competitor', rival }
  }
  return { kind: 'empty' }
}

/** Expands the cheap kind grid into full occupant models for the SVG world. */
export function buildCellOccupantGrid(
  state: SimulationState,
  occupantKindGrid: CellOccupantKind[][],
  width: number,
  height: number,
): CellOccupant[][] {
  const grid: CellOccupant[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({ kind: 'empty' as const })),
  )
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      grid[y]![x] = occupantFromGrid(occupantKindGrid, x, y, state)
    }
  }
  return grid
}

/** Iso block style for a cell, taking the retail slot variant into account. */
export function blockAt(
  cityMap: CityMapState,
  grid: CellOccupantKind[][],
  x: number,
  y: number,
): IsoBlockStyle {
  const kind = getCityCellKind(cityMap, { x, y })
  const occ = grid[y]?.[x] ?? 'empty'
  const variant: CommercialSlotVariant | undefined =
    kind === 'commercial' ? (occ === 'competitor' ? 'competitor' : 'vacant') : undefined
  return isoBlockStyleForCell(kind, x, y, variant ?? 'vacant')
}
