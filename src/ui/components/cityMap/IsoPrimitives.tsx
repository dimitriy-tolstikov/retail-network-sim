import type { CityCellKind } from '@/domain'
import {
  isoBuildingPlatformCenter,
  isoBuildingTopPolygon,
  isoFootprintPoints,
  isoPlateTopPoints,
  isoTileMetrics,
  type IsoBlockStyle,
  type IsoBuildingStyle,
  type IsoLayout,
} from '../cityMapIsoLayout'
import { isoStreetLanePoints, isoStreetLaneSegments, offsetIsoStreetLane } from './isoStreetMarking'
import { buildStallKioskMesh, stallKioskPalette } from './isoStallKiosk'
import type { StreetNeighborMask, StreetTileVariant } from './streetTileVariant'

export type IsoCellEmphasisVariant = 'vacant' | 'competitor' | 'player' | 'selected' | 'neutral'

const EMPHASIS_FACE: Record<
  IsoCellEmphasisVariant,
  { plate: string; edge: string; top: string; left: string; right: string }
> = {
  vacant: {
    plate: 'rgba(250, 204, 21, 0.45)',
    edge: '#ca8a04',
    top: '#fef08a',
    left: '#facc15',
    right: '#eab308',
  },
  competitor: {
    plate: 'rgba(251, 146, 60, 0.48)',
    edge: '#ea580c',
    top: '#fdba74',
    left: '#fb923c',
    right: '#f97316',
  },
  player: {
    plate: 'rgba(45, 212, 191, 0.42)',
    edge: '#0f766e',
    top: '#5eead4',
    left: '#14b8a6',
    right: '#0d9488',
  },
  selected: {
    plate: 'rgba(22, 119, 255, 0.36)',
    edge: '#1677ff',
    top: '#69b1ff',
    left: '#4096ff',
    right: '#0958d9',
  },
  neutral: {
    plate: 'rgba(255, 255, 255, 0.32)',
    edge: 'rgba(100, 116, 139, 0.75)',
    top: '#f1f5f9',
    left: '#e2e8f0',
    right: '#cbd5e1',
  },
}

export function IsoBuildingPrism({
  cx,
  cy,
  layout,
  building,
  edgeStroke = 'rgba(51,65,85,0.3)',
  edgeWidth = 0.2,
}: {
  cx: number
  cy: number
  layout: IsoLayout
  building: IsoBuildingStyle
  edgeStroke?: string
  edgeWidth?: number
}) {
  const { w, d } = isoTileMetrics(layout)
  const { cx: bx, cy: by } = isoBuildingPlatformCenter(cx, cy, layout, building.inset)
  const bw = w * building.inset
  const bd = d * building.inset
  const { top, left, right, bh } = building
  const yTop = by - bh
  const edge = edgeStroke
  return (
    <g>
      <polygon
        points={`${bx - bw},${yTop + bd} ${bx},${yTop + 2 * bd} ${bx},${by + 2 * bd} ${bx - bw},${by + bd}`}
        fill={left}
        stroke={edge}
        strokeWidth={edgeWidth}
        strokeLinejoin="round"
      />
      <polygon
        points={`${bx + bw},${yTop + bd} ${bx + bw},${by + bd} ${bx},${by + 2 * bd} ${bx},${yTop + 2 * bd}`}
        fill={right}
        stroke={edge}
        strokeWidth={edgeWidth}
        strokeLinejoin="round"
      />
      <polygon
        points={`${bx},${yTop} ${bx + bw},${yTop + bd} ${bx},${yTop + 2 * bd} ${bx - bw},${yTop + bd}`}
        fill={top}
        stroke={edge}
        strokeWidth={edgeWidth + 0.02}
        strokeLinejoin="round"
      />
    </g>
  )
}

/** Full-tile hover / selection tint drawn over the terrain mesh. */
export function IsoCellHoverEmphasis({
  cx,
  cy,
  layout,
  block,
  variant,
  showBuildingHeights = true,
}: {
  cx: number
  cy: number
  layout: IsoLayout
  block: IsoBlockStyle
  variant: IsoCellEmphasisVariant
  showBuildingHeights?: boolean
}) {
  const palette = EMPHASIS_FACE[variant]
  const plate = isoFootprintPoints(cx, cy, layout)
  const base = showBuildingHeights ? block.building : null
  const building: IsoBuildingStyle | null = base
    ? {
        inset: base.inset,
        bh: base.bh,
        top: palette.top,
        left: palette.left,
        right: palette.right,
      }
    : variant === 'neutral' || variant === 'selected' || variant === 'player'
      ? null
      : {
          inset: 0.76,
          bh: 7,
          top: palette.top,
          left: palette.left,
          right: palette.right,
        }

  return (
    <g pointerEvents="none" className="iso-cell-emphasis">
      <polygon
        points={plate}
        fill={palette.plate}
        stroke={palette.edge}
        strokeWidth={0.35}
        strokeLinejoin="round"
      />
      {building ? (
        <IsoBuildingPrism
          cx={cx}
          cy={cy}
          layout={layout}
          building={building}
          edgeStroke={palette.edge}
          edgeWidth={0.38}
        />
      ) : null}
    </g>
  )
}

export function IsoCellTerrain({
  cx,
  cy,
  layout,
  plateFill,
  building,
  kind,
  touchesWater,
  isMainAvenue,
  streetVariant,
  streetNeighbors,
  overlayFill,
}: {
  cx: number
  cy: number
  layout: IsoLayout
  plateFill: string
  building: IsoBuildingStyle | null
  kind: CityCellKind
  touchesWater: boolean
  isMainAvenue: boolean
  streetVariant?: StreetTileVariant | null
  streetNeighbors?: StreetNeighborMask | null
  overlayFill: string
}) {
  const { w, d } = isoTileMetrics(layout)
  const plate = isoFootprintPoints(cx, cy, layout)
  return (
    <g>
      <polygon points={plate} fill={plateFill} stroke="none" />
      {overlayFill !== 'transparent' ? (
        <polygon points={plate} fill={overlayFill} stroke="none" pointerEvents="none" />
      ) : null}
      {kind === 'street' && streetVariant ? (
        <IsoStreetSurface
          cx={cx}
          cy={cy}
          w={w}
          d={d}
          isMainAvenue={isMainAvenue}
          variant={streetVariant}
          neighbors={streetNeighbors ?? { west: false, east: false, north: false, south: false }}
        />
      ) : null}
      {kind === 'park' ? (
        <g pointerEvents="none">
          <ellipse
            cx={cx - w * 0.25}
            cy={cy + d * 0.9}
            rx={w * 0.22}
            ry={d * 0.38}
            fill="#4ade80"
          />
          <ellipse
            cx={cx + w * 0.18}
            cy={cy + d * 1.15}
            rx={w * 0.18}
            ry={d * 0.3}
            fill="#22c55e"
          />
        </g>
      ) : null}
      {touchesWater ? (
        <polygon
          points={plate}
          fill="none"
          stroke="rgba(14,116,144,0.55)"
          strokeWidth={0.65}
          pointerEvents="none"
        />
      ) : null}
      {building ? <IsoBuildingPrism cx={cx} cy={cy} layout={layout} building={building} /> : null}
    </g>
  )
}

function IsoStreetSurface({
  cx,
  cy,
  w,
  d,
  isMainAvenue,
  variant,
  neighbors: _neighbors,
}: {
  cx: number
  cy: number
  w: number
  d: number
  isMainAvenue: boolean
  variant: StreetTileVariant
  neighbors: StreetNeighborMask
}) {
  void _neighbors
  const laneStroke = isMainAvenue ? 'rgba(253, 224, 71, 0.9)' : 'rgba(241, 245, 249, 0.62)'
  const laneWidth = isMainAvenue ? 0.5 : 0.32
  const laneDash = isMainAvenue ? '0' : '1.4 1.5'
  const segments = isoStreetLaneSegments(cx, cy, w, d, variant)
  const avenueOffset = Math.min(w, d) * 0.11
  return (
    <g pointerEvents="none" className="iso-street-surface">
      <polygon
        points={isoPlateTopPoints(cx, cy, w, d)}
        fill="rgba(30, 41, 59, 0.08)"
        stroke="none"
      />
      {segments.map((seg, index) => (
        <g key={index}>
          <polyline
            points={isoStreetLanePoints(seg)}
            fill="none"
            stroke={laneStroke}
            strokeWidth={laneWidth}
            strokeLinecap="round"
            strokeDasharray={laneDash}
          />
          {isMainAvenue ? (
            <polyline
              points={isoStreetLanePoints(offsetIsoStreetLane(seg, avenueOffset))}
              fill="none"
              stroke="rgba(251, 191, 36, 0.6)"
              strokeWidth={0.24}
              strokeLinecap="round"
            />
          ) : null}
        </g>
      ))}
      {variant === 'intersection' ? (
        <circle cx={cx} cy={cy + d} r={Math.min(w, d) * 0.2} fill="rgba(15, 23, 42, 0.12)" />
      ) : null}
    </g>
  )
}

export function IsoStallKiosk({
  cx,
  cy,
  layout,
  active,
  elevated = true,
}: {
  cx: number
  cy: number
  layout: IsoLayout
  active: boolean
  elevated?: boolean
}) {
  const palette = stallKioskPalette(active)
  const mesh = buildStallKioskMesh(cx, cy, layout, elevated)
  const edgeSoft = 'rgba(15,23,42,0.22)'
  const flatAwning = !elevated && mesh.awningTop
  return (
    <g className="iso-stall-kiosk">
      <polygon
        points={mesh.counterPlate}
        fill={palette.counter}
        stroke={palette.edge}
        strokeWidth={0.18}
      />
      {mesh.boothLeft ? (
        <polygon
          points={mesh.boothLeft}
          fill={palette.left}
          stroke={edgeSoft}
          strokeWidth={0.2}
          strokeLinejoin="round"
        />
      ) : null}
      {mesh.boothRight ? (
        <polygon
          points={mesh.boothRight}
          fill={palette.right}
          stroke={edgeSoft}
          strokeWidth={0.2}
          strokeLinejoin="round"
        />
      ) : null}
      {mesh.boothTop ? (
        <polygon
          points={mesh.boothTop}
          fill={palette.top}
          stroke={palette.edge}
          strokeWidth={0.24}
          strokeLinejoin="round"
        />
      ) : null}
      {mesh.awningLeft ? (
        <polygon
          points={mesh.awningLeft}
          fill={palette.left}
          stroke={edgeSoft}
          strokeWidth={0.18}
          strokeLinejoin="round"
        />
      ) : null}
      {mesh.awningRight ? (
        <polygon
          points={mesh.awningRight}
          fill={palette.right}
          stroke={edgeSoft}
          strokeWidth={0.18}
          strokeLinejoin="round"
        />
      ) : null}
      {elevated && mesh.awningTop ? (
        <polygon
          points={mesh.awningTop}
          fill={palette.top}
          stroke={palette.edge}
          strokeWidth={0.26}
          strokeLinejoin="round"
        />
      ) : null}
      {flatAwning ? (
        <polygon
          points={mesh.awningTop}
          fill={palette.top}
          stroke={palette.edge}
          strokeWidth={0.28}
          strokeLinejoin="round"
        />
      ) : null}
    </g>
  )
}

export function isoBuildingTopPoints(
  cx: number,
  cy: number,
  layout: IsoLayout,
  building: IsoBuildingStyle,
): string {
  return isoBuildingTopPolygon(cx, cy, layout, building)
}
