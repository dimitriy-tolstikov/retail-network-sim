import { useMemo } from 'react'
import type { CityMapState, SimulationState } from '@/domain'
import type { CellOccupantKind } from '../cityMap/buildCityMapScene'
import type { CompetitorMarker } from '../cityMap/CityMapWorld'
import {
  competitorLabelTagWidth,
  isoBuildingLeaderTarget,
  isoCenterXY,
  isoStackHeight,
  layoutCompetitorLabels,
  type CompetitorLabelPlacement,
  type IsoLayout,
} from '../cityMapIsoLayout'
import { blockAt } from './occupants'

export interface CityMapOverlays {
  playerStoreByCell: Map<string, SimulationState['stores'][number]>
  competitorMarkerOverlays: CompetitorMarker[]
  competitorLabelById: Map<string, CompetitorLabelPlacement>
}

/** Derived marker/label data for the static world layer. */
export function useCityMapOverlays({
  state,
  cityMap,
  occupantKindGrid,
  layout,
  showBuildingHeights,
}: {
  state: SimulationState
  cityMap: CityMapState
  occupantKindGrid: CellOccupantKind[][]
  layout: IsoLayout
  showBuildingHeights: boolean
}): CityMapOverlays {
  const playerStoreByCell = useMemo(() => {
    const map = new Map<string, SimulationState['stores'][number]>()
    for (const store of state.stores) {
      if (!store.position) continue
      map.set(`${store.position.x},${store.position.y}`, store)
    }
    return map
  }, [state.stores])

  const competitorMarkerOverlays = useMemo(() => {
    const items = cityMap.competitors.map((rival) => ({
      pos: rival.position,
      rival,
      block: blockAt(cityMap, occupantKindGrid, rival.position.x, rival.position.y),
    }))
    items.sort((a, b) => a.pos.x + a.pos.y - (b.pos.x + b.pos.y) || a.pos.x - b.pos.x)
    return items
  }, [cityMap, occupantKindGrid])

  const competitorLabelById = useMemo(() => {
    const anchors = cityMap.competitors.map((rival) => {
      const { cx, cy } = isoCenterXY(rival.position.x, rival.position.y, layout)
      const block = blockAt(cityMap, occupantKindGrid, rival.position.x, rival.position.y)
      const lift = showBuildingHeights ? isoStackHeight(block) + 14 : 10
      const target = isoBuildingLeaderTarget(cx, cy, layout, block.building)
      return {
        id: rival.id,
        anchorX: cx,
        anchorY: cy - lift,
        targetX: target.x,
        targetY: target.y,
        tagW: competitorLabelTagWidth(rival.name),
      }
    })
    anchors.sort((a, b) => a.anchorX + a.anchorY - (b.anchorX + b.anchorY))
    return new Map(layoutCompetitorLabels(anchors).map((p) => [p.id, p]))
  }, [cityMap, layout, occupantKindGrid, showBuildingHeights])

  return { playerStoreByCell, competitorMarkerOverlays, competitorLabelById }
}
