import { forwardRef, useId, useImperativeHandle, useMemo, useRef, useState } from 'react'
import {
  cityLayoutVariantLabel,
  getCityMap,
  isUnlockGrantedForIntel,
  listCityDistrictLabels,
} from '@/domain'
import { buildCityMapScene, buildOccupantGrid } from '../cityMap/buildCityMapScene'
import type { CityMapWorldProps } from '../cityMap/CityMapWorld'
import type { CityMapLayerMode } from '../cityMap/types'
import { isoCellsByDepth, isoLayout } from '../cityMapIsoLayout'
import { CityMapDiagramView } from './CityMapDiagramView'
import { buildCellOccupantGrid } from './occupants'
import { useCellAction } from './useCellAction'
import { useCityMapOverlays } from './useCityMapOverlays'
import { useHoverCard } from './useHoverCard'
import { useHostSize } from './useHostSize'
import { useMapGestures, type DragSession } from './useMapGestures'
import { usePrefersFinePointer } from './usePrefersFinePointer'
import { useViewBoxControls } from './useViewBoxControls'
import type { CityMapDiagramHandle, CityMapDiagramProps } from './types'

export const CityMapDiagram = forwardRef<CityMapDiagramHandle, CityMapDiagramProps>(
  function CityMapDiagram(
    {
      state,
      mode = 'view',
      selected,
      onSelect,
      activeStoreId,
      onActiveStoreSelect,
      greenfieldOnly = false,
      acquireOnly = false,
      compact = false,
      showLayerControls = true,
    },
    ref,
  ) {
    const patternId = useId().replace(/:/g, '')
    const cityMap = getCityMap(state)
    const width = cityMap.width
    const height = cityMap.height
    const layout = useMemo(() => isoLayout(), [])
    const prefersFinePointer = usePrefersFinePointer()
    const [layerMode, setLayerMode] = useState<CityMapLayerMode>('districts')
    const [showCompetitorLabels, setShowCompetitorLabels] = useState(true)
    const [showBuildingHeights, setShowBuildingHeights] = useState(true)

    const hostRef = useRef<HTMLDivElement>(null)
    const dragSession = useRef<DragSession | null>(null)
    const { hostWidth, hostHeight } = useHostSize(hostRef)

    const { initialViewBox, viewBox, setViewBox, focusOnPosition, resetView, zoomBy } =
      useViewBoxControls({ cityMap, width, height, layout })

    useImperativeHandle(
      ref,
      () => ({
        focusOnPosition,
        focusOnStore: (storeId: string) => {
          const store = state.stores.find((s) => s.id === storeId)
          if (store?.position) {
            focusOnPosition(store.position)
          }
        },
      }),
      [focusOnPosition, state.stores],
    )

    const showPrices = isUnlockGrantedForIntel(state, 'prices')
    const showTurnover = isUnlockGrantedForIntel(state, 'turnover')

    const depthCells = useMemo(() => isoCellsByDepth(width, height), [width, height])
    const occupantKindGrid = useMemo(() => buildOccupantGrid(state, cityMap), [state, cityMap])
    const occupantGrid = useMemo(
      () => buildCellOccupantGrid(state, occupantKindGrid, width, height),
      [occupantKindGrid, state, height, width],
    )

    const scene = useMemo(
      () => buildCityMapScene(state, cityMap, layerMode, occupantKindGrid, depthCells),
      [state, cityMap, layerMode, occupantKindGrid, depthCells],
    )

    const districtLabels = useMemo(() => listCityDistrictLabels(cityMap), [cityMap])
    const variantLabel = cityMap.layoutVariant
      ? cityLayoutVariantLabel(cityMap.layoutVariant)
      : undefined

    const {
      hovered,
      hintPosition,
      hoverPointer,
      hoverCardModel,
      onHoverCell,
      onLeaveCell,
      clearHover,
      revealHover,
    } = useHoverCard({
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
    })

    const handleCellAction = useCellAction({
      state,
      mode,
      occupantGrid,
      greenfieldOnly,
      onSelect,
      onActiveStoreSelect,
      onRevealCell: revealHover,
    })

    const { isDragging, onPointerDown, onPointerMove, onPointerUp, onPointerCancel } =
      useMapGestures({
        hostRef,
        dragSessionRef: dragSession,
        viewBox,
        initialViewBox,
        setViewBox,
        onCellTap: handleCellAction,
      })

    const {
      playerStoreByCell,
      competitorMarkerOverlays,
      competitorLabelById,
      districtLabelPlacements,
      playerLabelByCell,
    } = useCityMapOverlays({
      state,
      cityMap,
      districtLabels,
      occupantKindGrid,
      layout,
      showBuildingHeights,
    })

    const worldProps: CityMapWorldProps = {
      state,
      cityMap,
      layout,
      scene,
      occupantGrid,
      playerStoreByCell,
      districtLabelPlacements,
      competitorMarkers: competitorMarkerOverlays,
      competitorLabelById,
      playerLabelByCell,
      showCompetitorLabels,
      showBuildingHeights,
      showTurnover,
      heatLayer: layerMode !== 'districts',
      hovered,
      selected,
      activeStoreId,
      mode,
      greenfieldOnly,
      acquireOnly,
      patternId,
      onCellAction: handleCellAction,
      onHoverCell,
      onLeaveCell,
    }

    return (
      <CityMapDiagramView
        compact={compact}
        hostRef={hostRef}
        isDragging={isDragging}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onMouseLeave={clearHover}
        showLayerControls={showLayerControls}
        layerMode={layerMode}
        onLayerChange={setLayerMode}
        layoutVariantLabel={variantLabel}
        onZoom={zoomBy}
        onResetView={resetView}
        prefersFinePointer={prefersFinePointer}
        hoverCardModel={hoverCardModel}
        hoverPointer={hoverPointer}
        hostWidth={hostWidth}
        hostHeight={hostHeight}
        hintPosition={hintPosition}
        viewBox={viewBox}
        patternId={patternId}
        worldProps={worldProps}
        showCompetitorLabels={showCompetitorLabels}
        onShowCompetitorLabelsChange={setShowCompetitorLabels}
        showBuildingHeights={showBuildingHeights}
        onShowBuildingHeightsChange={setShowBuildingHeights}
        showPrices={showPrices}
        showTurnover={showTurnover}
      />
    )
  },
)
