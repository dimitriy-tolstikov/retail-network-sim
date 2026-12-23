import type { MapPosition } from '@/domain/types'
import { clampPannedViewBox, isoCenterXY, type IsoLayout, type ViewBox } from '../cityMapIsoLayout'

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

export interface ViewportRect {
  left: number
  top: number
  width: number
  height: number
}

/**
 * CSS px per SVG user unit under `preserveAspectRatio="xMidYMid meet"`:
 * the viewBox is scaled uniformly and letterboxed inside the host.
 */
export function viewBoxScreenScale(rect: ViewportRect, vb: ViewBox): number {
  if (rect.width <= 0 || rect.height <= 0 || vb.w <= 0 || vb.h <= 0) return 0
  return Math.min(rect.width / vb.w, rect.height / vb.h)
}

/** Client point as normalized [0..1] coordinates inside the rendered viewBox. */
export function clientPointToViewBoxFraction(
  rect: ViewportRect,
  vb: ViewBox,
  clientX: number,
  clientY: number,
): { mx: number; my: number } {
  const scale = viewBoxScreenScale(rect, vb)
  if (scale <= 0) return { mx: 0.5, my: 0.5 }
  const contentW = vb.w * scale
  const contentH = vb.h * scale
  const offsetX = (rect.width - contentW) / 2
  const offsetY = (rect.height - contentH) / 2
  return {
    mx: (clientX - rect.left - offsetX) / contentW,
    my: (clientY - rect.top - offsetY) / contentH,
  }
}

/**
 * Applies a screen-pixel drag to a viewBox snapshot so the map follows the
 * cursor 1:1 at any zoom, clamped to the city frame.
 */
export function panViewBoxByScreenDelta(
  start: ViewBox,
  init: ViewBox,
  dxPx: number,
  dyPx: number,
  scale: number,
): ViewBox {
  if (scale <= 0) return start
  return clampPannedViewBox(
    {
      ...start,
      x: start.x - dxPx / scale,
      y: start.y - dyPx / scale,
    },
    init,
  )
}

/**
 * Wheel delta (px) → zoom factor. Exponential so trackpad and wheel feel the
 * same and small deltas accumulate consistently; clamped per event.
 */
export function zoomFactorFromWheelDelta(deltaY: number): number {
  if (!Number.isFinite(deltaY) || deltaY === 0) return 1
  const factor = Math.exp(deltaY / 600)
  return Math.min(1.25, Math.max(0.8, factor))
}

/** Wheel events may report lines (1) or pages (2) instead of pixels (0). */
export function normalizeWheelDelta(deltaY: number, deltaMode: number): number {
  if (deltaMode === 1) return deltaY * 16
  if (deltaMode === 2) return deltaY * 100
  return deltaY
}
