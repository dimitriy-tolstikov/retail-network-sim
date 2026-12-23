import { memo, type MouseEvent as ReactMouseEvent } from 'react'
import {
  canPlaceGreenfieldStore,
  CITY_CELL_LABELS,
  getCityCellKind,
  getProximityDemandFactor,
  isRetailPlacementCell,
  type CityCellKind,
  type CityDistrictLabel,
  type CityMapState,
  type MapPosition,
  type SimulationState,
  type StorePlacement,
} from '@/domain'
import { formatMoney } from '@/domain/money'
import type { CompetitorStore, StoreState } from '@/domain/types'
import type { CityMapScene } from './buildCityMapScene'
import {
  IsoBuildingPrism,
  IsoCellHoverEmphasis,
  IsoCellTerrain,
  IsoStallKiosk,
  type IsoCellEmphasisVariant,
} from './IsoPrimitives'
import { isoStallMarkerLift } from './isoStallKiosk'
import {
  COMPETITOR_LEADER_STROKE,
  COMPETITOR_TAG_H,
  COMPETITOR_TAG_STROKE,
  COMPETITOR_TAG_STROKE_COLOR,
  competitorLabelTagWidth,
  isoBuildingLeaderTarget,
  isoBuildingHitPoints,
  isoCenterXY,
  isoFootprintPoints,
  isoStackHeight,
  type CompetitorLabelPlacement,
  type IsoBlockStyle,
  type IsoLayout,
} from '../cityMapIsoLayout'

export type CellOccupant =
  | { kind: 'empty' }
  | { kind: 'player'; storeId: string; name: string }
  | { kind: 'competitor'; rival: CompetitorStore }

export interface CompetitorMarker {
  pos: MapPosition
  rival: CompetitorStore
  block: IsoBlockStyle
}

export interface CityMapWorldProps {
  state: SimulationState
  cityMap: CityMapState
  layout: IsoLayout
  scene: CityMapScene
  occupantGrid: CellOccupant[][]
  playerStoreByCell: Map<string, StoreState>
  districtLabels: CityDistrictLabel[]
  competitorMarkers: CompetitorMarker[]
  competitorLabelById: Map<string, CompetitorLabelPlacement>
  showCompetitorLabels: boolean
  showBuildingHeights: boolean
  showTurnover: boolean
  /** Demand/competition heat layers also tint the buildings, not only plates. */
  heatLayer: boolean
  hovered: MapPosition | null
  selected?: StorePlacement | null
  activeStoreId?: string
  mode: 'view' | 'pick'
  greenfieldOnly: boolean
  acquireOnly: boolean
  patternId: string
  onCellAction: (pos: MapPosition) => void
  onHoverCell: (pos: MapPosition, event: ReactMouseEvent<SVGPolygonElement>) => void
  onLeaveCell: () => void
}

function cellKey(pos: MapPosition): string {
  return `${pos.x},${pos.y}`
}

/** Neutral base under the heat tint so district palette does not mix in. */
const HEAT_NEUTRAL_PLATE = '#ffffff'
const HEAT_NEUTRAL_BUILDING = { top: '#ffffff', left: '#f1f5f9', right: '#e2e8f0' }

function isStallMarker(
  state: SimulationState,
  cityMap: CityMapState,
  position: MapPosition,
): boolean {
  if (state.stage === 'stall') return true
  return getCityCellKind(cityMap, position) !== 'commercial'
}

/**
 * The static city layer. Memoized so pan/zoom (viewBox changes) and hover
 * pointer tracking re-render only the SVG shell instead of hundreds of cells.
 */
export const CityMapWorld = memo(function CityMapWorld({
  state,
  cityMap,
  layout,
  scene,
  occupantGrid,
  playerStoreByCell,
  districtLabels,
  competitorMarkers,
  competitorLabelById,
  showCompetitorLabels,
  showBuildingHeights,
  showTurnover,
  heatLayer,
  hovered,
  selected,
  activeStoreId,
  mode,
  greenfieldOnly,
  acquireOnly,
  patternId,
  onCellAction,
  onHoverCell,
  onLeaveCell,
}: CityMapWorldProps) {
  function isSelected(pos: MapPosition): boolean {
    return selected != null && selected.position.x === pos.x && selected.position.y === pos.y
  }

  function isHighlighted(pos: MapPosition): boolean {
    const occ = occupantGrid[pos.y]?.[pos.x]
    if (occ?.kind === 'player' && occ.storeId === activeStoreId) return true
    return isSelected(pos)
  }

  function cellEmphasisVariant(
    pos: MapPosition,
    kind: CityCellKind,
    occ: CellOccupant | undefined,
  ): IsoCellEmphasisVariant | null {
    const cellHovered = hovered != null && hovered.x === pos.x && hovered.y === pos.y
    const retailVacant = isRetailPlacementCell(kind) && occ?.kind === 'empty'
    const retailRival = isRetailPlacementCell(kind) && occ?.kind === 'competitor'

    if (isSelected(pos) && mode === 'pick') return 'selected'
    if (isHighlighted(pos) && occ?.kind === 'player') return 'player'
    if (cellHovered) {
      if (retailVacant) return 'vacant'
      if (retailRival) return 'competitor'
      if (occ?.kind === 'player') return 'player'
      return 'neutral'
    }
    return null
  }

  function canPickCell(pos: MapPosition): boolean {
    const occ = occupantGrid[pos.y]?.[pos.x]
    if (mode !== 'pick') return false
    if (acquireOnly) return occ?.kind === 'competitor'
    if (greenfieldOnly) {
      return occ?.kind === 'empty' && canPlaceGreenfieldStore(state, pos)
    }
    if (occ?.kind === 'competitor') return true
    if (occ?.kind === 'empty') return canPlaceGreenfieldStore(state, pos)
    return false
  }

  return (
    <g className="city-map-iso-world">
      {scene.cells.map((cell) => {
        const pos = { x: cell.x, y: cell.y }
        const { cx, cy } = isoCenterXY(cell.x, cell.y, layout)
        const occ = occupantGrid[cell.y]?.[cell.x]
        const emphasis = cellEmphasisVariant(pos, cell.kind, occ)
        const playerStore = playerStoreByCell.get(cellKey(pos))
        const shownBuilding =
          showBuildingHeights && cell.block.building ? cell.block.building : null
        const building =
          shownBuilding && heatLayer
            ? { ...shownBuilding, ...HEAT_NEUTRAL_BUILDING }
            : shownBuilding
        return (
          <g key={cellKey(pos)}>
            <IsoCellTerrain
              cx={cx}
              cy={cy}
              layout={layout}
              plateFill={heatLayer ? HEAT_NEUTRAL_PLATE : cell.block.plate}
              kind={cell.kind}
              touchesWater={cell.touchesWater}
              isMainAvenue={cell.isMainAvenue}
              streetVariant={cell.streetVariant}
              overlayFill={heatLayer ? 'transparent' : cell.overlayFill}
            />
            {heatLayer && cell.overlayFill !== 'transparent' ? (
              <polygon
                points={isoFootprintPoints(cx, cy, layout)}
                fill={cell.overlayFill}
                stroke="none"
                pointerEvents="none"
              />
            ) : null}
            {building ? (
              <>
                <IsoBuildingPrism cx={cx} cy={cy} layout={layout} building={building} />
                {heatLayer && cell.overlayFill !== 'transparent' ? (
                  <IsoBuildingPrism
                    cx={cx}
                    cy={cy}
                    layout={layout}
                    building={{
                      ...building,
                      top: cell.overlayFill,
                      left: cell.overlayFill,
                      right: cell.overlayFill,
                    }}
                    edgeStroke="none"
                    edgeWidth={0}
                  />
                ) : null}
              </>
            ) : null}
            {emphasis ? (
              <IsoCellHoverEmphasis
                cx={cx}
                cy={cy}
                layout={layout}
                block={cell.block}
                variant={emphasis}
                showBuildingHeights={showBuildingHeights}
              />
            ) : null}
            {playerStore ? (
              <g
                data-cell-x={pos.x}
                data-cell-y={pos.y}
                style={{ cursor: mode === 'view' ? 'pointer' : undefined }}
                pointerEvents="none"
              >
                {isStallMarker(state, cityMap, pos) ? (
                  <IsoStallKiosk
                    cx={cx}
                    cy={cy}
                    layout={layout}
                    active={playerStore.id === activeStoreId}
                    elevated={showBuildingHeights}
                  />
                ) : (
                  <>
                    <circle
                      cx={cx}
                      cy={cy - (building ? isoStackHeight(cell.block) + 14 : 10)}
                      r={11}
                      fill="#ffffff"
                      stroke={playerStore.id === activeStoreId ? '#0b5f59' : '#0f766e'}
                      strokeWidth={playerStore.id === activeStoreId ? 2.5 : 2}
                    />
                    <circle
                      cx={cx}
                      cy={cy - (building ? isoStackHeight(cell.block) + 14 : 10)}
                      r={8}
                      fill={playerStore.id === activeStoreId ? '#0f766e' : '#14b8a6'}
                    />
                  </>
                )}
                <title>
                  {(() => {
                    const proximity = getProximityDemandFactor(state, playerStore)
                    return (
                      playerStore.name + (proximity < 1 ? ` · спрос ×${proximity.toFixed(2)}` : '')
                    )
                  })()}
                </title>
              </g>
            ) : null}
          </g>
        )
      })}

      {districtLabels.map((district) => {
        const { cx, cy } = isoCenterXY(district.position.x, district.position.y, layout)
        return (
          <text
            key={`${district.label}-${district.position.x}-${district.position.y}`}
            x={cx}
            y={cy - 6}
            textAnchor="middle"
            fontSize={6.5}
            fill="#0f172a"
            stroke="rgba(255,255,255,0.92)"
            strokeWidth={2.2}
            strokeLinejoin="round"
            paintOrder="stroke"
            fontWeight={700}
            pointerEvents="none"
            fontFamily="ui-sans-serif, system-ui"
          >
            {district.label}
          </text>
        )
      })}

      {scene.cells.map((cell) => {
        const { x, y, kind, block } = cell
        const pos = { x, y }
        const occ = occupantGrid[y]?.[x]
        const { cx, cy } = isoCenterXY(x, y, layout)
        const pickable = canPickCell(pos)
        const ownStore = mode === 'view' && occ?.kind === 'player' ? occ : null
        const interactive = pickable || ownStore != null
        // Hit the building prism when it is drawn (tall buildings win over the
        // tiles they cover); otherwise the flat tile diamond is the target.
        const shownBuilding = showBuildingHeights ? block.building : null
        const points = shownBuilding
          ? isoBuildingHitPoints(cx, cy, layout, shownBuilding)
          : isoFootprintPoints(cx, cy, layout)

        return (
          <polygon
            key={`hit-${cellKey(pos)}`}
            data-cell-x={x}
            data-cell-y={y}
            points={points}
            fill="transparent"
            stroke="none"
            style={{
              cursor: interactive ? 'pointer' : 'default',
            }}
            onMouseEnter={(e) => onHoverCell(pos, e)}
            onMouseMove={(e) => onHoverCell(pos, e)}
            onMouseLeave={onLeaveCell}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            onKeyDown={(e) => {
              if (!interactive) return
              if (e.key !== 'Enter' && e.key !== ' ') return
              e.preventDefault()
              onCellAction(pos)
            }}
            aria-label={
              ownStore
                ? `${ownStore.name} — ваша точка`
                : pickable
                  ? `${CITY_CELL_LABELS[kind]}${occ?.kind === 'competitor' ? ', выкуп' : ', аренда помещения'}`
                  : undefined
            }
          />
        )
      })}

      {competitorMarkers.map((item) => {
        const { cx, cy } = isoCenterXY(item.pos.x, item.pos.y, layout)
        const lift =
          showBuildingHeights && item.block.building ? isoStackHeight(item.block) + 14 : 10
        if (!showCompetitorLabels) return null

        const rival = item.rival
        const buildingForLeader = showBuildingHeights ? item.block.building : null
        const leaderTarget = isoBuildingLeaderTarget(cx, cy, layout, buildingForLeader)
        const nameTagW = competitorLabelTagWidth(rival.name)
        const tagH = COMPETITOR_TAG_H
        const fallbackLabelY = cy - lift - tagH + 1
        const label = competitorLabelById.get(rival.id) ?? {
          anchorX: cx,
          anchorY: cy - lift,
          labelX: cx - nameTagW / 2,
          labelY: fallbackLabelY,
          offsetX: 0,
          offsetY: 0,
          leaderFromX: cx,
          leaderFromY: fallbackLabelY + tagH,
          leaderToX: leaderTarget.x,
          leaderToY: leaderTarget.y,
          tagW: nameTagW,
          tagH,
        }
        const tagW = label.tagW ?? nameTagW
        const labelCx = label.labelX + tagW / 2
        const labelFontSize = tagW >= 52 ? 4.2 : 4.5
        return (
          <g key={rival.id} pointerEvents="none">
            <line
              x1={label.leaderFromX}
              y1={label.leaderFromY}
              x2={label.leaderToX}
              y2={label.leaderToY}
              stroke={COMPETITOR_TAG_STROKE_COLOR}
              strokeWidth={COMPETITOR_LEADER_STROKE}
              strokeOpacity={0.85}
              markerEnd={`url(#iso-rival-arrow-${patternId})`}
            />
            <rect
              x={label.labelX}
              y={label.labelY}
              width={tagW}
              height={tagH}
              rx={3}
              fill="#fff7ed"
              stroke={COMPETITOR_TAG_STROKE_COLOR}
              strokeWidth={COMPETITOR_TAG_STROKE}
            />
            <text
              x={labelCx}
              y={label.labelY + tagH - 2.5}
              textAnchor="middle"
              fontSize={labelFontSize}
              fill="#9a3412"
              fontFamily="ui-sans-serif, system-ui"
            >
              {rival.name}
            </text>
            {showTurnover ? (
              <text
                x={labelCx}
                y={label.labelY - 2}
                textAnchor="middle"
                fontSize={3.8}
                fill="#c2410c"
                fontFamily="ui-monospace, monospace"
              >
                {formatMoney(rival.estimatedDailyRevenueCents)}
              </text>
            ) : null}
            <title>
              {rival.name}
              {showTurnover ? ` · ~${formatMoney(rival.estimatedDailyRevenueCents)}/день` : ''}
            </title>
          </g>
        )
      })}

      {/* «ВЫ» is a label, not a map object: draw it last so district and
          competitor labels can never cover it. */}
      {scene.cells.map((cell) => {
        const playerStore = playerStoreByCell.get(cellKey(cell))
        if (!playerStore) return null
        const { cx, cy } = isoCenterXY(cell.x, cell.y, layout)
        const stall = isStallMarker(state, cityMap, cell)
        const hasBuilding = showBuildingHeights && cell.block.building
        const markerY = stall
          ? cy - isoStallMarkerLift(layout, showBuildingHeights)
          : cy - (hasBuilding ? isoStackHeight(cell.block) + 14 : 10)
        return (
          <text
            key={`you-${cell.x}-${cell.y}`}
            data-you-marker={playerStore.id}
            x={cx}
            y={markerY + 3}
            textAnchor="middle"
            fontSize={8.5}
            fill="#fff"
            stroke="#0f766e"
            strokeWidth={1.15}
            strokeLinejoin="round"
            paintOrder="stroke"
            fontWeight={900}
            letterSpacing={0.2}
            fontFamily="ui-sans-serif, system-ui"
            pointerEvents="none"
          >
            ВЫ
          </text>
        )
      })}
    </g>
  )
})
