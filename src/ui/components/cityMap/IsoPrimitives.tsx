import type { CityCellKind } from '@/domain'
import {
  isoBuildingTopPolygon,
  isoFootprintPoints,
  isoPlateTopPoints,
  isoTileMetrics,
  type IsoBuildingStyle,
  type IsoLayout,
} from '../cityMapIsoLayout'

export function IsoBuildingPrism({
  cx,
  cy,
  layout,
  building,
}: {
  cx: number
  cy: number
  layout: IsoLayout
  building: IsoBuildingStyle
}) {
  const { w, d } = isoTileMetrics(layout)
  const bw = w * building.inset
  const bd = d * building.inset
  const { top, left, right, bh } = building
  const yTop = cy - bh
  const edge = 'rgba(51,65,85,0.3)'
  return (
    <g>
      <polygon
        points={`${cx - bw},${yTop + bd} ${cx},${yTop + 2 * bd} ${cx},${cy + 2 * bd} ${cx - bw},${cy + bd}`}
        fill={left}
        stroke={edge}
        strokeWidth={0.2}
        strokeLinejoin="round"
      />
      <polygon
        points={`${cx + bw},${yTop + bd} ${cx + bw},${cy + bd} ${cx},${cy + 2 * bd} ${cx},${yTop + 2 * bd}`}
        fill={right}
        stroke={edge}
        strokeWidth={0.2}
        strokeLinejoin="round"
      />
      <polygon
        points={`${cx},${yTop} ${cx + bw},${yTop + bd} ${cx},${yTop + 2 * bd} ${cx - bw},${yTop + bd}`}
        fill={top}
        stroke={edge}
        strokeWidth={0.22}
        strokeLinejoin="round"
      />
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
      {kind === 'street' ? (
        <g pointerEvents="none">
          <polyline
            points={`${cx - w * 0.55},${cy + d * 0.55} ${cx + w * 0.55},${cy + d * 1.45}`}
            fill="none"
            stroke={isMainAvenue ? 'rgba(30,41,59,0.45)' : 'rgba(51,65,85,0.28)'}
            strokeWidth={isMainAvenue ? 0.9 : 0.45}
            strokeLinecap="round"
          />
          <polyline
            points={`${cx - w * 0.55},${cy + d * 1.45} ${cx + w * 0.55},${cy + d * 0.55}`}
            fill="none"
            stroke="rgba(148,163,184,0.22)"
            strokeWidth={0.35}
            strokeLinecap="round"
          />
        </g>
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

export function IsoStallKiosk({
  cx,
  cy,
  layout,
  active,
}: {
  cx: number
  cy: number
  layout: IsoLayout
  active: boolean
}) {
  const { w, d } = isoTileMetrics(layout)
  const bw = w * 0.55
  const bd = d * 0.55
  const bh = 7
  const yTop = cy - bh - d * 0.2
  const top = active ? '#5eead4' : '#99f6e4'
  const left = active ? '#0f766e' : '#14b8a6'
  const right = active ? '#0d9488' : '#0f766e'
  return (
    <g>
      <polygon
        points={`${cx},${yTop} ${cx + bw},${yTop + bd} ${cx},${yTop + 2 * bd} ${cx - bw},${yTop + bd}`}
        fill={top}
        stroke="#0f766e"
        strokeWidth={0.3}
      />
      <polygon
        points={`${cx - bw},${yTop + bd} ${cx},${yTop + 2 * bd} ${cx},${cy + d} ${cx - bw},${cy + d - bd}`}
        fill={left}
        stroke="rgba(15,23,42,0.2)"
        strokeWidth={0.2}
      />
      <polygon
        points={`${cx + bw},${yTop + bd} ${cx + bw},${cy + d - bd} ${cx},${cy + d} ${cx},${yTop + 2 * bd}`}
        fill={right}
        stroke="rgba(15,23,42,0.2)"
        strokeWidth={0.2}
      />
      <polygon
        points={isoPlateTopPoints(cx, cy, w * 0.62, d * 0.62)}
        fill="#fef9c3"
        stroke="none"
      />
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
