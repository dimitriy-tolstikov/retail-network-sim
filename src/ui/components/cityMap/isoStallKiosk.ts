import {
  isoBuildingPlatformCenter,
  isoPlateTopPoints,
  isoTileMetrics,
  type IsoLayout,
} from '../cityMapIsoLayout'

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

/** Vertical offset for the «ВЫ» label above the stall marker. */
export function isoStallMarkerLift(layout: IsoLayout, elevated: boolean): number {
  const { d } = isoTileMetrics(layout)
  if (!elevated) {
    return 8 + d * 0.15
  }
  const boothBh = 5
  const awningBh = 2.5
  return boothBh + awningBh + d * 0.35 + 6
}

/** Bottom of the kiosk booth sits on the building platform (same anchor as IsoBuildingPrism). */
export function stallKioskPlatformY(
  cx: number,
  cy: number,
  layout: IsoLayout,
  elevated: boolean,
): number {
  const { d } = isoTileMetrics(layout)
  const boothInset = 0.58
  const { cy: by } = isoBuildingPlatformCenter(cx, cy, layout, boothInset)
  if (!elevated) {
    return isoBuildingPlatformCenter(cx, cy, layout, 0.74).cy
  }
  return by + d * boothInset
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
  const counterInset = elevated ? 0.7 : 0.74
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

  const inset = 0.58
  const { cx: bx, cy: by } = isoBuildingPlatformCenter(cx, cy, layout, inset)
  const bw = w * inset
  const bd = d * inset
  const boothBh = 4.5
  const yBoothTop = by - boothBh

  const boothLeft = `${bx - bw},${yBoothTop + bd} ${bx},${yBoothTop + 2 * bd} ${bx},${by + 2 * bd} ${bx - bw},${by + bd}`
  const boothRight = `${bx + bw},${yBoothTop + bd} ${bx + bw},${by + bd} ${bx},${by + 2 * bd} ${bx},${yBoothTop + 2 * bd}`
  const boothTop = `${bx},${yBoothTop} ${bx + bw},${yBoothTop + bd} ${bx},${yBoothTop + 2 * bd} ${bx - bw},${yBoothTop + bd}`

  const awInset = 0.78
  const awBh = 2.2
  const abw = w * awInset
  const abd = d * awInset
  const yAwTop = yBoothTop - awBh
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
