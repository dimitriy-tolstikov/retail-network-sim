import type { CityCellKind, CityMapState, SimulationState } from '@/domain'
import {
  getCellCompetitionFactor,
  getCellDemandFactor,
  getCityCellKind,
  isMainAvenueCell,
} from '@/domain'
import type { MapPosition } from '@/domain/types'
import {
  isoBlockStyleForCell,
  isoStackHeight,
  type CommercialSlotVariant,
  type IsoBlockStyle,
} from '../cityMapIsoLayout'
import { layerOverlayFill } from './layerColors'
import {
  classifyStreetTile,
  streetNeighborMask,
  type StreetNeighborMask,
  type StreetTileVariant,
} from './streetTileVariant'
import type { CityMapLayerMode } from './types'

export type CellOccupantKind = 'empty' | 'player' | 'competitor'

export interface CityMapSceneCell {
  x: number
  y: number
  kind: CityCellKind
  block: IsoBlockStyle
  stackHeight: number
  overlayFill: string
  touchesWater: boolean
  isMainAvenue: boolean
  streetVariant: StreetTileVariant | null
  streetNeighbors: StreetNeighborMask | null
}

export interface CityMapScene {
  cells: CityMapSceneCell[]
  width: number
  height: number
}

function touchesVoid(cityMap: CityMapState, x: number, y: number): boolean {
  const neighbors = [
    { x: x + 1, y },
    { x: x - 1, y },
    { x, y: y + 1 },
    { x, y: y - 1 },
  ]
  return neighbors.some((n) => getCityCellKind(cityMap, n) === 'void')
}

export function commercialVariantAt(
  kind: CityCellKind,
  occupant: CellOccupantKind,
): CommercialSlotVariant | undefined {
  if (kind !== 'commercial') return undefined
  return occupant === 'competitor' ? 'competitor' : 'vacant'
}

export function buildOccupantGrid(
  state: SimulationState,
  cityMap: CityMapState,
): CellOccupantKind[][] {
  const { width, height } = cityMap
  const grid: CellOccupantKind[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 'empty'),
  )
  for (const store of state.stores) {
    if (!store.position) continue
    const { x, y } = store.position
    if (y >= 0 && y < height && x >= 0 && x < width) {
      grid[y]![x] = 'player'
    }
  }
  for (const rival of cityMap.competitors) {
    const { x, y } = rival.position
    if (y >= 0 && y < height && x >= 0 && x < width) {
      grid[y]![x] = 'competitor'
    }
  }
  return grid
}

export function buildCityMapScene(
  state: SimulationState,
  cityMap: CityMapState,
  layerMode: CityMapLayerMode,
  occupantGrid: CellOccupantKind[][],
  depthOrder: MapPosition[],
): CityMapScene {
  const cells: CityMapSceneCell[] = []
  for (const { x, y } of depthOrder) {
    const kind = getCityCellKind(cityMap, { x, y })
    if (kind === 'void') continue
    const occupant = occupantGrid[y]?.[x] ?? 'empty'
    const variant = commercialVariantAt(kind, occupant)
    const block = isoBlockStyleForCell(kind, x, y, variant ?? 'vacant')
    const demandFactor = getCellDemandFactor(state, { x, y })
    const competitionFactor = getCellCompetitionFactor(state, { x, y })
    const kindAt = (gx: number, gy: number) => getCityCellKind(cityMap, { x: gx, y: gy })
    const streetMask = kind === 'street' ? streetNeighborMask(kindAt, x, y) : null
    cells.push({
      x,
      y,
      kind,
      block,
      stackHeight: isoStackHeight(block),
      overlayFill: layerOverlayFill(layerMode, kind, demandFactor, competitionFactor),
      touchesWater: touchesVoid(cityMap, x, y),
      isMainAvenue: isMainAvenueCell(kind, kindAt, x, y),
      streetVariant: streetMask ? classifyStreetTile(streetMask) : null,
      streetNeighbors: streetMask,
    })
  }
  return { cells, width: cityMap.width, height: cityMap.height }
}
