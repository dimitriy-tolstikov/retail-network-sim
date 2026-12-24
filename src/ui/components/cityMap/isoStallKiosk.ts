import {
  getCityCellKind,
  type CityMapState,
  type MapPosition,
  type SimulationState,
} from '@/domain'
import {
  isoBuildingPlatformCenter,
  isoPlateTopPoints,
  isoTileMetrics,
  type IsoLayout,
} from '../cityMapIsoLayout'

/** Stalls and non-commercial points use the kiosk marker instead of a pin. */
export function isStallMarker(
  state: SimulationState,
  cityMap: CityMapState,
  position: MapPosition,
): boolean {
  if (state.stage === 'stall') return true
  return getCityCellKind(cityMap, position) !== 'commercial'
}

export interface StallKioskPalette {
  top: string
  left: string
  right: string
  counter: string
  edge: string
}

export function stallKioskPalette(active: boolean): StallKioskPalette {
  return {
    top: active ? '#5eead4' : '#99f6e4',
    left: active ? '#0f766e' : '#14b8a6',
    right: active ? '#0d9488' : '#0f766e',
    counter: '#fef9c3',
    edge: '#0f766e',
  }
}

/** Booth footprint inside the tile (the counter plate is wider). */
export const STALL_BOOTH_INSET = 0.54
/** Visible booth wall height. */
export const STALL_BOOTH_HEIGHT = 5
/** Awning stays close to the booth: a huge overhang reads as a flat plate. */
export const STALL_AWNING_INSET = 0.64
export const STALL_AWNING_HEIGHT = 1.4
/** Gap between the awning top and the «ВЫ» label baseline offset. */
export const STALL_LABEL_GAP = 5

/** Vertical offset for the «ВЫ» label above the stall marker. */
export function isoStallMarkerLift(layout: IsoLayout, elevated: boolean): number {
  const { d } = isoTileMetrics(layout)
  if (!elevated) {
    return 8 + d * 0.15
  }
  const { cy: by } = isoBuildingPlatformCenter(0, 0, layout, STALL_BOOTH_INSET)
  const awningTopY = by - STALL_BOOTH_HEIGHT - STALL_AWNING_HEIGHT
  return -awningTopY + STALL_LABEL_GAP
}

/** Bottom of the kiosk booth sits on the building platform (same anchor as IsoBuildingPrism). */
export function stallKioskPlatformY(
  cx: number,
  cy: number,
  layout: IsoLayout,
  elevated: boolean,
): number {
  const { d } = isoTileMetrics(layout)
  const { cy: by } = isoBuildingPlatformCenter(cx, cy, layout, STALL_BOOTH_INSET)
  if (!elevated) {
    return isoBuildingPlatformCenter(cx, cy, layout, 0.74).cy
  }
  return by + d * STALL_BOOTH_INSET
}

export interface StallKioskMesh {
  counterPlate: string
  awningTop?: string
  awningLeft?: string
  awningRight?: string
  boothLeft?: string
  boothRight?: string
  boothTop?: string
}

export function buildStallKioskMesh(
  cx: number,
  cy: number,
  layout: IsoLayout,
  elevated: boolean,
): StallKioskMesh {
  const { w, d } = isoTileMetrics(layout)
  const counterInset = elevated ? 0.72 : 0.74
  const { cx: counterX, cy: counterY } = isoBuildingPlatformCenter(cx, cy, layout, counterInset)
  const cw = w * counterInset
  const cd = d * counterInset
  const counterPlate = isoPlateTopPoints(counterX, counterY, cw, cd)

  if (!elevated) {
    const aw = w * 0.52
    const ad = d * 0.52
    const { cx: awX, cy: awY } = isoBuildingPlatformCenter(cx, cy, layout, 0.52)
    return {
      counterPlate,
      awningTop: isoPlateTopPoints(awX, awY - 1.2, aw, ad),
    }
  }

  const { cx: bx, cy: by } = isoBuildingPlatformCenter(cx, cy, layout, STALL_BOOTH_INSET)
  const bw = w * STALL_BOOTH_INSET
  const bd = d * STALL_BOOTH_INSET
  const yBoothTop = by - STALL_BOOTH_HEIGHT

  const boothLeft = `${bx - bw},${yBoothTop + bd} ${bx},${yBoothTop + 2 * bd} ${bx},${by + 2 * bd} ${bx - bw},${by + bd}`
  const boothRight = `${bx + bw},${yBoothTop + bd} ${bx + bw},${by + bd} ${bx},${by + 2 * bd} ${bx},${yBoothTop + 2 * bd}`
  const boothTop = `${bx},${yBoothTop} ${bx + bw},${yBoothTop + bd} ${bx},${yBoothTop + 2 * bd} ${bx - bw},${yBoothTop + bd}`

  const abw = w * STALL_AWNING_INSET
  const abd = d * STALL_AWNING_INSET
  const yAwTop = yBoothTop - STALL_AWNING_HEIGHT
  const awningLeft = `${bx - abw},${yAwTop + abd} ${bx},${yAwTop + 2 * abd} ${bx},${yBoothTop + 2 * abd} ${bx - abw},${yBoothTop + abd}`
  const awningRight = `${bx + abw},${yAwTop + abd} ${bx + abw},${yBoothTop + abd} ${bx},${yBoothTop + 2 * abd} ${bx},${yAwTop + 2 * abd}`
  const awningTop = `${bx},${yAwTop} ${bx + abw},${yAwTop + abd} ${bx},${yAwTop + 2 * abd} ${bx - abw},${yAwTop + abd}`

  return {
    counterPlate,
    boothLeft,
    boothRight,
    boothTop,
    awningLeft,
    awningRight,
    awningTop,
  }
}
