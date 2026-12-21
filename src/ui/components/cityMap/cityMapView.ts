import type { MapPosition } from '@/domain/types'
import { isoCenterXY, type IsoLayout, type ViewBox } from '../cityMapIsoLayout'

export function viewBoxFocusedOnCell(
  position: MapPosition,
  layout: IsoLayout,
  current: ViewBox,
): ViewBox {
  const { cx, cy } = isoCenterXY(position.x, position.y, layout)
  return {
    x: cx - current.w / 2,
    y: cy - current.h / 2,
    w: current.w,
    h: current.h,
  }
}
