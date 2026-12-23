import type { CityCellKind } from '@/domain'
import type { MapPosition } from '@/domain/types'

export const ISO_CELL = 34
export const ISO_PAD = 20
/** Slightly zoomed-out default framing so markers and labels breathe. */
export const ISO_INITIAL_VIEW_OUT_FACTOR = 1.1

export const COMPETITOR_TAG_W = 20
export const COMPETITOR_TAG_H = 10
/** Thin orange outline on competitor name tags (not a heavy frame). */
export const COMPETITOR_TAG_STROKE = 0.25
export const COMPETITOR_TAG_STROKE_COLOR = '#ea580c'
export const COMPETITOR_LEADER_STROKE = 0.5

const COMPETITOR_LABEL_CHAR_W = 2.55
const COMPETITOR_LABEL_PAD = 5
const COMPETITOR_LABEL_MIN_W = 22
const COMPETITOR_LABEL_MAX_W = 92

/** Width of the SVG name tag from full store title (fontSize ~4.5). */
export function competitorLabelTagWidth(label: string): number {
  const raw = label.length * COMPETITOR_LABEL_CHAR_W + COMPETITOR_LABEL_PAD
  return Math.min(COMPETITOR_LABEL_MAX_W, Math.max(COMPETITOR_LABEL_MIN_W, raw))
}

export interface IsoLayout {
  w: number
  d: number
  ox: number
  oy: number
}

export interface IsoBuildingStyle {
  inset: number
  bh: number
  top: string
  left: string
  right: string
}

export interface IsoBlockStyle {
  plate: string
  building: IsoBuildingStyle | null
}

/** Retail building face on a commercial cell: gold = free slot, orange = rival. */
export type CommercialSlotVariant = 'vacant' | 'competitor'

/** Terrain plate colors — single source for the iso renderer and the map legend. */
export const ISO_PLATE_COLORS: Record<CityCellKind, string> = {
  void: '#a8d4ea',
  street: '#374151',
  park: '#86efac',
  residential_low: '#e8edf2',
  residential_mid: '#dce4ec',
  residential_high: '#cbd5e1',
  commercial: '#fefce8',
}

const COMMERCIAL_VACANT: IsoBlockStyle = {
  plate: ISO_PLATE_COLORS.commercial,
  building: {
    inset: 0.76,
    bh: 8,
    top: '#fde047',
    left: '#ca8a04',
    right: '#a16207',
  },
}

const COMMERCIAL_COMPETITOR: IsoBlockStyle = {
  plate: ISO_PLATE_COLORS.commercial,
  building: {
    inset: 0.76,
    bh: 8,
    top: '#fdba74',
    left: '#fb923c',
    right: '#ea580c',
  },
}

export interface ViewBox {
  x: number
  y: number
  w: number
  h: number
}

export function isoLayout(): IsoLayout {
  const w = ISO_CELL * 0.28
  const d = ISO_CELL * 0.14
  const ox = ISO_PAD + ISO_CELL * 2.2
  const oy = ISO_PAD + ISO_CELL * 0.6
  return { w, d, ox, oy }
}

export function isoCenterXY(x: number, y: number, layout: IsoLayout): { cx: number; cy: number } {
  const { w, d, ox, oy } = layout
  return {
    cx: ox + (x - y) * w,
    cy: oy + (x + y) * d,
  }
}

export function isoTileMetrics(layout: IsoLayout): { w: number; d: number } {
  return { w: layout.w, d: layout.d }
}

function cellBuildSeed(x: number, y: number): number {
  return (x * 73856093) ^ (y * 19349663)
}

function withResidentialVariance(
  building: IsoBuildingStyle,
  x: number,
  y: number,
): IsoBuildingStyle {
  const seed = cellBuildSeed(x, y)
  const bhDelta = (seed % 5) - 2
  const insetDelta = ((seed >> 3) % 3) * 0.008 - 0.008
  return {
    ...building,
    bh: Math.max(4, building.bh + bhDelta),
    inset: clamp01(building.inset + insetDelta, 0.7, 0.86),
  }
}

function clamp01(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function isoBlockStyle(
  kind: CityCellKind,
  commercialVariant: CommercialSlotVariant = 'vacant',
): IsoBlockStyle {
  return isoBlockStyleForCell(kind, 0, 0, commercialVariant)
}

export function isoBlockStyleForCell(
  kind: CityCellKind,
  x: number,
  y: number,
  commercialVariant: CommercialSlotVariant = 'vacant',
): IsoBlockStyle {
  let plate = ISO_PLATE_COLORS.residential_mid
  let building: IsoBuildingStyle | null = null
  switch (kind) {
    case 'void':
      plate = ISO_PLATE_COLORS.void
      break
    case 'street':
      plate = ISO_PLATE_COLORS.street
      break
    case 'park':
      plate = ISO_PLATE_COLORS.park
      break
    case 'commercial':
      return commercialVariant === 'competitor'
        ? { ...COMMERCIAL_COMPETITOR }
        : { ...COMMERCIAL_VACANT }
    case 'residential_high':
      plate = ISO_PLATE_COLORS.residential_high
      building = withResidentialVariance(
        {
          inset: 0.78,
          bh: 13,
          top: '#94a3b8',
          left: '#64748b',
          right: '#475569',
        },
        x,
        y,
      )
      break
    case 'residential_mid':
      plate = ISO_PLATE_COLORS.residential_mid
      building = withResidentialVariance(
        {
          inset: 0.78,
          bh: 9,
          top: '#b8c5d2',
          left: '#94a3b8',
          right: '#64748b',
        },
        x,
        y,
      )
      break
    case 'residential_low':
      plate = ISO_PLATE_COLORS.residential_low
      building = withResidentialVariance(
        {
          inset: 0.8,
          bh: 6,
          top: '#dce4ec',
          left: '#b8c5d2',
          right: '#94a3b8',
        },
        x,
        y,
      )
      break
    default:
      break
  }
  return { plate, building }
}

export function isoStackHeight(style: IsoBlockStyle): number {
  return style.building ? style.building.bh : 0
}

/** Screen point on the building prism for competitor leader lines (top face center). */
export function isoBuildingLeaderTarget(
  cx: number,
  cy: number,
  layout: IsoLayout,
  building: IsoBuildingStyle | null,
): { x: number; y: number } {
  if (!building) {
    return { x: cx, y: cy }
  }
  const { d } = isoTileMetrics(layout)
  const yTop = isoBuildingRoofTopY(cx, cy, layout, building)
  return { x: cx, y: yTop + d * building.inset }
}

export function isoPlateTopPoints(cx: number, cy: number, w: number, d: number): string {
  return `${cx},${cy} ${cx + w},${cy + d} ${cx},${cy + 2 * d} ${cx - w},${cy + d}`
}

export function isoFootprintPoints(cx: number, cy: number, layout: IsoLayout): string {
  const { w, d } = isoTileMetrics(layout)
  return isoPlateTopPoints(cx, cy, w, d)
}

/** Center of the tile's top-face diamond in screen space. */
export function isoTileDiamondCenter(
  cx: number,
  cy: number,
  layout: IsoLayout,
): { cx: number; cy: number } {
  const { d } = isoTileMetrics(layout)
  return { cx, cy: cy + d }
}

/**
 * Top vertex of an inset footprint uniformly scaled inside the tile diamond
 * (equal margin on all four sides).
 */
export function isoBuildingPlatformCenter(
  cx: number,
  cy: number,
  layout: IsoLayout,
  inset: number,
): { cx: number; cy: number } {
  const { d } = isoTileMetrics(layout)
  return { cx, cy: cy + d * (1 - inset) }
}

export function isoBuildingRoofTopY(
  cx: number,
  cy: number,
  layout: IsoLayout,
  building: IsoBuildingStyle,
): number {
  const { cy: by } = isoBuildingPlatformCenter(cx, cy, layout, building.inset)
  return by - building.bh
}

export function isoBuildingTopPolygon(
  cx: number,
  cy: number,
  layout: IsoLayout,
  building: IsoBuildingStyle,
): string {
  const { w, d } = isoTileMetrics(layout)
  const { cx: bx, cy: by } = isoBuildingPlatformCenter(cx, cy, layout, building.inset)
  const bw = w * building.inset
  const bd = d * building.inset
  const yTop = by - building.bh
  return `${bx},${yTop} ${bx + bw},${yTop + bd} ${bx},${yTop + 2 * bd} ${bx - bw},${yTop + bd}`
}

/**
 * Projected silhouette of the building prism (roof plus the two visible
 * walls) in perimeter order: used as the pointer hit area so tall buildings
 * win over the tiles they visually cover.
 */
export function isoBuildingHitPoints(
  cx: number,
  cy: number,
  layout: IsoLayout,
  building: IsoBuildingStyle,
): string {
  const { w, d } = isoTileMetrics(layout)
  const { cx: bx, cy: by } = isoBuildingPlatformCenter(cx, cy, layout, building.inset)
  const bw = w * building.inset
  const bd = d * building.inset
  const yTop = by - building.bh
  return (
    `${bx},${yTop} ${bx + bw},${yTop + bd} ${bx + bw},${by + bd} ` +
    `${bx},${by + 2 * bd} ${bx - bw},${by + bd} ${bx - bw},${yTop + bd}`
  )
}

/** Painter order: back → front (smaller x+y first, then smaller x). */
export function isoCellsByDepth(width: number, height: number): MapPosition[] {
  const cells: MapPosition[] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      cells.push({ x, y })
    }
  }
  cells.sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x)
  return cells
}

export function computeIsoInitialViewBox(
  width: number,
  height: number,
  cellKindAt: (x: number, y: number) => CityCellKind,
): ViewBox {
  const layout = isoLayout()
  const cells = isoCellsByDepth(width, height)
  const { w, d } = isoTileMetrics(layout)
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const { x, y } of cells) {
    const kind = cellKindAt(x, y)
    // Клетки «за городом» не участвуют в кадрировании — их плиты не рисуем.
    if (kind === 'void') {
      continue
    }
    const { cx, cy } = isoCenterXY(x, y, layout)
    const bh = isoStackHeight(isoBlockStyle(kind))
    minX = Math.min(minX, cx - w - 8)
    maxX = Math.max(maxX, cx + w + 8)
    minY = Math.min(minY, cy - bh - 8)
    maxY = Math.max(maxY, cy + 2 * d + 36)
  }
  const margin = 24
  const tight: ViewBox = {
    x: minX - margin,
    y: minY - margin,
    w: maxX - minX + margin * 2,
    h: maxY - minY + margin * 2,
  }
  return expandViewBox(tight, ISO_INITIAL_VIEW_OUT_FACTOR)
}

export function expandViewBox(vb: ViewBox, factor: number): ViewBox {
  if (factor <= 1) {
    return vb
  }
  const extraW = vb.w * (factor - 1)
  const extraH = vb.h * (factor - 1)
  return {
    x: vb.x - extraW / 2,
    y: vb.y - extraH / 2,
    w: vb.w * factor,
    h: vb.h * factor,
  }
}

export interface CompetitorLabelAnchor {
  id: string
  /** Default label slot above the cell (not the building mesh). */
  anchorX: number
  anchorY: number
  /** Leader line tip on the iso building (falls back to anchor when omitted). */
  targetX?: number
  targetY?: number
  tagW?: number
}

export interface CompetitorLabelPlacement {
  id: string
  anchorX: number
  anchorY: number
  labelX: number
  labelY: number
  offsetX: number
  offsetY: number
  leaderFromX: number
  leaderFromY: number
  leaderToX: number
  leaderToY: number
  tagW: number
  tagH: number
}

interface LabelRect {
  x: number
  y: number
  w: number
  h: number
}

function labelRectsOverlap(a: LabelRect, b: LabelRect, gap: number): boolean {
  return !(
    a.x + a.w + gap <= b.x ||
    b.x + b.w + gap <= a.x ||
    a.y + a.h + gap <= b.y ||
    b.y + b.h + gap <= a.y
  )
}

const COMPETITOR_LABEL_OFFSET_CANDIDATES: ReadonlyArray<{ dx: number; dy: number }> = [
  { dx: 0, dy: 0 },
  { dx: -12, dy: 0 },
  { dx: 12, dy: 0 },
  { dx: 0, dy: -9 },
  { dx: -12, dy: -9 },
  { dx: 12, dy: -9 },
  { dx: -20, dy: 0 },
  { dx: 20, dy: 0 },
  { dx: 0, dy: -16 },
  { dx: -20, dy: -9 },
  { dx: 20, dy: -9 },
]

/** Place competitor name tags so bounding boxes do not overlap (screen space). */
export function layoutCompetitorLabels(
  anchors: CompetitorLabelAnchor[],
  options?: { tagW?: number; tagH?: number; gap?: number },
): CompetitorLabelPlacement[] {
  const tagW = options?.tagW ?? COMPETITOR_TAG_W
  const tagH = options?.tagH ?? COMPETITOR_TAG_H
  const gap = options?.gap ?? 3
  const placed: LabelRect[] = []
  const out: CompetitorLabelPlacement[] = []

  for (const anchor of anchors) {
    const anchorTagW = anchor.tagW ?? tagW
    let chosen = { dx: 0, dy: 0 }
    let rect: LabelRect = {
      x: anchor.anchorX - anchorTagW / 2,
      y: anchor.anchorY - tagH + 1,
      w: anchorTagW,
      h: tagH,
    }
    for (const { dx, dy } of COMPETITOR_LABEL_OFFSET_CANDIDATES) {
      const candidate: LabelRect = {
        x: anchor.anchorX - anchorTagW / 2 + dx,
        y: anchor.anchorY - tagH + 1 + dy,
        w: anchorTagW,
        h: tagH,
      }
      if (!placed.some((other) => labelRectsOverlap(candidate, other, gap))) {
        chosen = { dx, dy }
        rect = candidate
        break
      }
    }
    placed.push(rect)
    const leaderToX = anchor.targetX ?? anchor.anchorX
    const leaderToY = anchor.targetY ?? anchor.anchorY
    const leaderStart = competitorLabelLeaderStart(
      rect.x,
      rect.y,
      anchorTagW,
      tagH,
      leaderToX,
      leaderToY,
    )
    out.push({
      id: anchor.id,
      anchorX: anchor.anchorX,
      anchorY: anchor.anchorY,
      labelX: rect.x,
      labelY: rect.y,
      offsetX: chosen.dx,
      offsetY: chosen.dy,
      leaderFromX: leaderStart.x,
      leaderFromY: leaderStart.y,
      leaderToX,
      leaderToY,
      tagW: anchorTagW,
      tagH,
    })
  }
  return out
}

/** Edge of the placed label box toward the building target (iso cube). */
export function competitorLabelLeaderStart(
  labelX: number,
  labelY: number,
  tagW: number,
  tagH: number,
  anchorX: number,
  anchorY: number,
): { x: number; y: number } {
  const cx = labelX + tagW / 2
  const cy = labelY + tagH / 2
  const dx = anchorX - cx
  const dy = anchorY - cy
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
    return { x: cx, y: labelY + tagH }
  }
  const hw = tagW / 2
  const hh = tagH / 2
  const scale = Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh)
  return { x: cx + dx / scale, y: cy + dy / scale }
}

export function viewBoxToAttribute(vb: ViewBox): string {
  return `${vb.x} ${vb.y} ${vb.w} ${vb.h}`
}

export function clampZoomedViewBox(vb: ViewBox, init: ViewBox, factor: number): ViewBox {
  const nw = Math.min(init.w * 3, Math.max(init.w * 0.35, vb.w * factor))
  const nh = nw * (vb.h / vb.w)
  return { ...vb, w: nw, h: nh }
}

/** Extra pan room beyond the city frame, as a fraction of the view size. */
export const PAN_OVERSCROLL_RATIO = 0.2

/**
 * One axis of the pan clamp. While zoomed in the view stays inside the initial
 * framing (plus a small overscroll so it can always be nudged, even at the
 * default zoom); while zoomed out the initial framing stays inside the view
 * (so the city cannot be lost).
 */
function clampAxisToFrame(
  value: number,
  size: number,
  frameStart: number,
  frameSize: number,
): number {
  if (size <= frameSize) {
    const slack = size * PAN_OVERSCROLL_RATIO
    const min = frameStart - slack
    const max = frameStart + frameSize - size + slack
    return Math.min(Math.max(value, min), max)
  }
  const min = frameStart + frameSize - size
  const max = frameStart
  return Math.min(Math.max(value, min), max)
}

/** Keeps the city in frame when panning at any zoom level. */
export function clampPannedViewBox(vb: ViewBox, init: ViewBox): ViewBox {
  return {
    ...vb,
    x: clampAxisToFrame(vb.x, vb.w, init.x, init.w),
    y: clampAxisToFrame(vb.y, vb.h, init.y, init.h),
  }
}

export function zoomViewBoxAtPoint(
  vb: ViewBox,
  init: ViewBox,
  factor: number,
  mx: number,
  my: number,
): ViewBox {
  const scaled = clampZoomedViewBox(vb, init, factor)
  const fx = vb.x + mx * vb.w
  const fy = vb.y + my * vb.h
  return clampPannedViewBox(
    {
      x: fx - mx * scaled.w,
      y: fy - my * scaled.h,
      w: scaled.w,
      h: scaled.h,
    },
    init,
  )
}
