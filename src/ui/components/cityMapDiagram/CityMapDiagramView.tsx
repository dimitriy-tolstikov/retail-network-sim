import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import type { MapPosition } from '@/domain'
import { CityMapHoverCard, type CityMapHoverCardModel } from '../cityMap/CityMapHoverCard'
import type { CityMapWorldProps } from '../cityMap/CityMapWorld'
import type { ViewBox } from '../cityMapIsoLayout'
import type { CityMapLayerMode } from '../cityMap/types'
import { CityMapCanvas } from './CityMapCanvas'
import { CityMapDisplayOptions } from './CityMapDisplayOptions'
import { CityMapHint } from './CityMapHint'
import { CityMapLegend } from './CityMapLegend'
import { CityMapToolbar } from './CityMapToolbar'
import { cityMapRootStyle, intelHintStyle } from './styles'

export interface CityMapDiagramViewProps {
  compact: boolean
  hostRef: RefObject<HTMLDivElement | null>
  isDragging: boolean
  onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => void
  onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => void
  onPointerUp: (e: ReactPointerEvent<HTMLDivElement>) => void
  onPointerCancel: (e: ReactPointerEvent<HTMLDivElement>) => void
  onMouseLeave: () => void
  showLayerControls: boolean
  layerMode: CityMapLayerMode
  onLayerChange: (layer: CityMapLayerMode) => void
  layoutVariantLabel?: string
  onZoom: (factor: number) => void
  onResetView: () => void
  prefersFinePointer: boolean
  hoverCardModel: CityMapHoverCardModel | null
  hoverPointer: { x: number; y: number } | null
  hostWidth: number
  hostHeight: number
  hintPosition: MapPosition | null
  viewBox: ViewBox
  patternId: string
  worldProps: CityMapWorldProps
  showCompetitorLabels: boolean
  onShowCompetitorLabelsChange: (value: boolean) => void
  showBuildingHeights: boolean
  onShowBuildingHeightsChange: (value: boolean) => void
  showPrices: boolean
  showTurnover: boolean
}

/** Presentational shell around the map: host, toolbar, hover card, legend, hints. */
export function CityMapDiagramView({
  compact,
  hostRef,
  isDragging,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onMouseLeave,
  showLayerControls,
  layerMode,
  onLayerChange,
  layoutVariantLabel,
  onZoom,
  onResetView,
  prefersFinePointer,
  hoverCardModel,
  hoverPointer,
  hostWidth,
  hostHeight,
  hintPosition,
  viewBox,
  patternId,
  worldProps,
  showCompetitorLabels,
  onShowCompetitorLabelsChange,
  showBuildingHeights,
  onShowBuildingHeightsChange,
  showPrices,
  showTurnover,
}: CityMapDiagramViewProps) {
  return (
    <div
      className="city-map-root"
      style={{ ...cityMapRootStyle, ...(compact ? { padding: 8 } : {}) }}
      aria-label="Карта города"
    >
      <div
        ref={hostRef}
        className={
          isDragging ? 'city-map-iso-host city-map-iso-host--dragging' : 'city-map-iso-host'
        }
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onMouseLeave={onMouseLeave}
      >
        <CityMapToolbar
          showLayerControls={showLayerControls}
          layerMode={layerMode}
          onLayerChange={onLayerChange}
          layoutVariantLabel={layoutVariantLabel}
          onZoom={onZoom}
          onResetView={onResetView}
        />

        {prefersFinePointer && !isDragging && hoverCardModel && hoverPointer ? (
          <CityMapHoverCard
            model={hoverCardModel}
            pointerX={hoverPointer.x}
            pointerY={hoverPointer.y}
            hostWidth={hostWidth}
            hostHeight={hostHeight}
          />
        ) : null}

        <CityMapCanvas
          viewBox={viewBox}
          compact={compact}
          patternId={patternId}
          world={worldProps}
        />
      </div>

      <CityMapLegend />

      <CityMapDisplayOptions
        showCompetitorLabels={showCompetitorLabels}
        onShowCompetitorLabelsChange={onShowCompetitorLabelsChange}
        showBuildingHeights={showBuildingHeights}
        onShowBuildingHeightsChange={onShowBuildingHeightsChange}
      />

      <CityMapHint
        prefersFinePointer={prefersFinePointer}
        hintPosition={hintPosition}
        hoverCardModel={hoverCardModel}
      />

      {!showPrices && !showTurnover ? (
        <p className="city-map-intel-hint" style={intelHintStyle}>
          Оборот и цены конкурентов на карте — откройте модули разведки в автоматике.
        </p>
      ) : null}
    </div>
  )
}
