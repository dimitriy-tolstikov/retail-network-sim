import {
  useCallback,
  useMemo,
  useState,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
} from 'react'
import {
  canPlaceGreenfieldStore,
  getCellCompetitionFactor,
  getCellDemandFactor,
  getCityCellKind,
  getPopulationDemandFactor,
  getStorePlacementCostCents,
  isRetailPlacementCell,
  NETWORK_EXTRA_STORE_COST_CENTS,
  type CityDistrictLabel,
  type CityMapState,
  type MapPosition,
  type SimulationState,
  type StorePlacement,
} from '@/domain'
import { formatMoney } from '@/domain/money'
import type { CityMapHoverCardModel } from '../cityMap/CityMapHoverCard'
import type { CellOccupant } from '../cityMap/CityMapWorld'
import { formatPlacementCostHint } from '../cityMap/placementHint'
import type { CityMapInteractionMode } from './types'
import type { DragSession } from './useMapGestures'

export interface HoverCardState {
  hovered: MapPosition | null
  hintPosition: MapPosition | null
  hoverPointer: { x: number; y: number } | null
  hoverCardModel: CityMapHoverCardModel | null
  onHoverCell: (pos: MapPosition, e: ReactMouseEvent<SVGPolygonElement>) => void
  onLeaveCell: () => void
  clearHover: () => void
  revealHover: (pos: MapPosition) => void
}

/** Hovered/tapped cell, its cursor position and the derived hover card model. */
export function useHoverCard({
  state,
  cityMap,
  occupantGrid,
  districtLabels,
  mode,
  selected,
  showPrices,
  showTurnover,
  hostRef,
  dragSession,
}: {
  state: SimulationState
  cityMap: CityMapState
  occupantGrid: CellOccupant[][]
  districtLabels: CityDistrictLabel[]
  mode: CityMapInteractionMode
  selected?: StorePlacement | null
  showPrices: boolean
  showTurnover: boolean
  hostRef: RefObject<HTMLDivElement | null>
  dragSession: RefObject<DragSession | null>
}): HoverCardState {
  const [hovered, setHovered] = useState<MapPosition | null>(null)
  const [hoverPointer, setHoverPointer] = useState<{ x: number; y: number } | null>(null)

  const onHoverCell = useCallback(
    (pos: MapPosition, e: ReactMouseEvent<SVGPolygonElement>) => {
      // While panning/pinching the hover probe would only add renders.
      if (dragSession.current) return
      setHovered((prev) => (prev && prev.x === pos.x && prev.y === pos.y ? prev : pos))
      const host = hostRef.current
      if (!host) return
      const rect = host.getBoundingClientRect()
      setHoverPointer({ x: e.clientX - rect.left, y: e.clientY - rect.top })
    },
    [dragSession, hostRef],
  )

  const onLeaveCell = useCallback(() => {
    setHoverPointer(null)
  }, [])

  const clearHover = useCallback(() => {
    setHovered(null)
    setHoverPointer(null)
  }, [])

  const revealHover = useCallback((pos: MapPosition) => {
    setHovered(pos)
  }, [])

  const hintPosition = hovered ?? (selected ? selected.position : null)

  const hoverCardModel = useMemo(() => {
    if (!hintPosition) return null
    const kind = getCityCellKind(cityMap, hintPosition)
    const occ = occupantGrid[hintPosition.y]?.[hintPosition.x]
    const population = getPopulationDemandFactor(cityMap, hintPosition)
    const demandFactor = getCellDemandFactor(state, hintPosition)
    const competitionFactor = getCellCompetitionFactor(state, hintPosition)

    let placementHint: string | undefined
    if (mode === 'pick' || isRetailPlacementCell(kind)) {
      if (occ?.kind === 'empty' && canPlaceGreenfieldStore(state, hintPosition)) {
        placementHint = formatPlacementCostHint(
          getStorePlacementCostCents('greenfield', undefined, cityMap),
        )
      } else if (occ?.kind === 'competitor') {
        placementHint = formatPlacementCostHint(
          getStorePlacementCostCents('acquire', occ.rival.id, cityMap) +
            (state.stage === 'network' ? NETWORK_EXTRA_STORE_COST_CENTS : 0),
        )
      }
    }

    const intelLines: string[] = []
    if (occ?.kind === 'competitor') {
      if (showTurnover) {
        intelLines.push(
          `Разведка · оборот ~${formatMoney(occ.rival.estimatedDailyRevenueCents)}/день`,
        )
      }
      if (showPrices) {
        const sample = state.catalog[0]
        if (sample) {
          const tag = occ.rival.priceCents[sample.id] ?? sample.priceCents
          intelLines.push(`Разведка · ${sample.name}: ${formatMoney(tag)}`)
        }
      }
    }

    const district = districtLabels.find(
      (d) =>
        Math.abs(d.position.x - hintPosition.x) <= 2 &&
        Math.abs(d.position.y - hintPosition.y) <= 2,
    )

    return {
      position: hintPosition,
      kind,
      populationFactor: population,
      demandFactor,
      competitionFactor,
      districtLabel: district?.label,
      occupantTitle:
        occ?.kind === 'player' ? occ.name : occ?.kind === 'competitor' ? occ.rival.name : undefined,
      placementHint,
      intelLines,
    }
  }, [cityMap, districtLabels, hintPosition, mode, occupantGrid, showPrices, showTurnover, state])

  return {
    hovered,
    hintPosition,
    hoverPointer,
    hoverCardModel,
    onHoverCell,
    onLeaveCell,
    clearHover,
    revealHover,
  }
}
