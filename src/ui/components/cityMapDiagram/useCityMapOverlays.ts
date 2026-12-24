import { useMemo } from 'react'
import type { CityDistrictLabel, CityMapState, SimulationState } from '@/domain'
import type { CellOccupantKind } from '../cityMap/buildCityMapScene'
import type { CompetitorMarker } from '../cityMap/CityMapWorld'
import { isoStallMarkerLift, isStallMarker } from '../cityMap/isoStallKiosk'
import {
  competitorLabelTagWidth,
  isoBuildingLeaderTarget,
  isoCenterXY,
  isoStackHeight,
  layoutCompetitorLabels,
  layoutDistrictLabels,
  layoutPlayerLabels,
  type CompetitorLabelPlacement,
  type DistrictLabelPlacement,
  type IsoLayout,
  type LabelRect,
  type PlayerLabelPlacement,
} from '../cityMapIsoLayout'
import { blockAt } from './occupants'

export interface CityMapOverlays {
  playerStoreByCell: Map<string, SimulationState['stores'][number]>
  competitorMarkerOverlays: CompetitorMarker[]
  competitorLabelById: Map<string, CompetitorLabelPlacement>
  districtLabelPlacements: DistrictLabelPlacement[]
  playerLabelByCell: Map<string, PlayerLabelPlacement>
}

function labelObstacle(rect: LabelRect): LabelRect {
  return { x: rect.x, y: rect.y, w: rect.w, h: rect.h }
}

/** Derived marker/label data for the static world layer. */
export function useCityMapOverlays({
  state,
  cityMap,
  districtLabels,
  occupantKindGrid,
  layout,
  showBuildingHeights,
}: {
  state: SimulationState
  cityMap: CityMapState
  districtLabels: CityDistrictLabel[]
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

  const playerLabelByCell = useMemo(() => {
    const anchors = state.stores.flatMap((store) => {
      if (!store.position) return []
      const { x, y } = store.position
      const { cx, cy } = isoCenterXY(x, y, layout)
      const block = blockAt(cityMap, occupantKindGrid, x, y)
      const stall = isStallMarker(state, cityMap, store.position)
      const hasBuilding = showBuildingHeights && block.building
      const markerY = stall
        ? cy - isoStallMarkerLift(layout, showBuildingHeights)
        : cy - (hasBuilding ? isoStackHeight(block) + 14 : 10)
      return [{ id: `${x},${y}`, anchorX: cx, baselineY: markerY + 3, depth: x + y, x }]
    })
    anchors.sort((a, b) => a.depth - b.depth || a.x - b.x)
    return new Map(layoutPlayerLabels(anchors).map((placement) => [placement.id, placement]))
  }, [state, cityMap, occupantKindGrid, layout, showBuildingHeights])

  const districtLabelPlacements = useMemo(() => {
    const anchors = districtLabels.map((district) => {
      const { cx, cy } = isoCenterXY(district.position.x, district.position.y, layout)
      return {
        id: `${district.label}-${district.position.x}-${district.position.y}`,
        label: district.label,
        anchorX: cx,
        anchorY: cy - 6,
      }
    })
    const obstacles = Array.from(playerLabelByCell.values(), labelObstacle)
    return layoutDistrictLabels(anchors, { obstacles })
  }, [districtLabels, layout, playerLabelByCell])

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
    const obstacles: LabelRect[] = [
      ...Array.from(playerLabelByCell.values(), labelObstacle),
      ...districtLabelPlacements.map(labelObstacle),
    ]
    return new Map(
      layoutCompetitorLabels(anchors, { obstacles }).map((placement) => [placement.id, placement]),
    )
  }, [
    cityMap,
    layout,
    occupantKindGrid,
    showBuildingHeights,
    playerLabelByCell,
    districtLabelPlacements,
  ])

  return {
    playerStoreByCell,
    competitorMarkerOverlays,
    competitorLabelById,
    districtLabelPlacements,
    playerLabelByCell,
  }
}
