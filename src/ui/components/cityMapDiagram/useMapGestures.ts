import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import type { MapPosition } from '@/domain'
import {
  clientPointToViewBoxFraction,
  normalizeWheelDelta,
  panViewBoxByScreenDelta,
  viewBoxScreenScale,
  zoomFactorFromWheelDelta,
} from '../cityMap/cityMapView'
import { zoomViewBoxAtPoint, type ViewBox } from '../cityMapIsoLayout'

const DRAG_THRESHOLD_PX = 5

export interface DragSession {
  pointerId: number
  startClientX: number
  startClientY: number
  startVb: ViewBox
  /** CSS px per user unit at drag start (uniform, letterbox aware). */
  scale: number
  moved: boolean
  pendingClick: MapPosition | null
}

export interface MapGestureHandlers {
  isDragging: boolean
  onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => void
  onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => void
  onPointerUp: (e: ReactPointerEvent<HTMLDivElement>) => void
  onPointerCancel: (e: ReactPointerEvent<HTMLDivElement>) => void
}

/**
 * Pointer pan, wheel zoom and two-finger pinch for the map host.
 * A pointer press that never crosses the drag threshold is treated as a cell tap.
 */
export function useMapGestures({
  hostRef,
  dragSessionRef,
  viewBox,
  initialViewBox,
  setViewBox,
  onCellTap,
}: {
  hostRef: RefObject<HTMLDivElement | null>
  dragSessionRef: RefObject<DragSession | null>
  viewBox: ViewBox
  initialViewBox: ViewBox
  setViewBox: (update: (vb: ViewBox) => ViewBox) => void
  onCellTap: (pos: MapPosition) => void
}): MapGestureHandlers {
  const [isDragging, setIsDragging] = useState(false)
  const pinchSession = useRef<{ distance: number } | null>(null)
  const activePointers = useRef<Set<number>>(new Set())

  const applyZoomAtClientPoint = useCallback(
    (clientX: number, clientY: number, factor: number): void => {
      const svg = hostRef.current?.querySelector('svg')
      const rect = svg?.getBoundingClientRect()
      if (!rect) return
      // The viewBox aspect ratio is invariant (zoom/pan keep w/h ratio), so
      // the initial framing maps client points exactly like the current one.
      const { mx, my } = clientPointToViewBoxFraction(rect, initialViewBox, clientX, clientY)
      setViewBox((vb) => zoomViewBoxAtPoint(vb, initialViewBox, factor, mx, my))
    },
    [hostRef, initialViewBox, setViewBox],
  )

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault()
      e.stopPropagation()
      const factor = zoomFactorFromWheelDelta(normalizeWheelDelta(e.deltaY, e.deltaMode))
      if (factor === 1) return
      applyZoomAtClientPoint(e.clientX, e.clientY, factor)
    }
    const pinchDistance = (touches: TouchList): number => {
      const [a, b] = [touches[0]!, touches[1]!]
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    }
    const pinchCenter = (touches: TouchList): { x: number; y: number } => {
      const [a, b] = [touches[0]!, touches[1]!]
      return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }
    }
    const onTouchStart = (e: TouchEvent): void => {
      if (e.touches.length !== 2) return
      // Second finger: pinch takes over from the one-finger pan.
      dragSessionRef.current = null
      setIsDragging(false)
      pinchSession.current = { distance: pinchDistance(e.touches) }
    }
    const onTouchMove = (e: TouchEvent): void => {
      if (e.touches.length !== 2) return
      e.preventDefault()
      e.stopPropagation()
      const session = pinchSession.current
      if (!session) {
        pinchSession.current = { distance: pinchDistance(e.touches) }
        return
      }
      const dist = pinchDistance(e.touches)
      if (session.distance <= 0) return
      const factor = dist / session.distance
      session.distance = dist
      const center = pinchCenter(e.touches)
      applyZoomAtClientPoint(center.x, center.y, factor)
    }
    const endPinch = (e: TouchEvent): void => {
      if (e.touches.length >= 2) return
      pinchSession.current = null
    }
    host.addEventListener('wheel', onWheel, { passive: false })
    host.addEventListener('touchstart', onTouchStart, { passive: true })
    host.addEventListener('touchmove', onTouchMove, { passive: false })
    host.addEventListener('touchend', endPinch)
    host.addEventListener('touchcancel', endPinch)
    return () => {
      host.removeEventListener('wheel', onWheel)
      host.removeEventListener('touchstart', onTouchStart)
      host.removeEventListener('touchmove', onTouchMove)
      host.removeEventListener('touchend', endPinch)
      host.removeEventListener('touchcancel', endPinch)
    }
  }, [applyZoomAtClientPoint, dragSessionRef, hostRef, initialViewBox])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return
    activePointers.current.add(e.pointerId)
    // Multi-touch: pinch-zoom owns the gesture, one-finger pan must not fight it.
    if (activePointers.current.size > 1) return
    if ((e.target as HTMLElement).closest('.city-map-iso-toolbar')) return
    const hitEl = (e.target as HTMLElement).closest('[data-cell-x]')
    let pendingClick: MapPosition | null = null
    if (hitEl) {
      const x = Number(hitEl.getAttribute('data-cell-x'))
      const y = Number(hitEl.getAttribute('data-cell-y'))
      if (Number.isFinite(x) && Number.isFinite(y)) {
        pendingClick = { x, y }
      }
    }
    const svg = hostRef.current?.querySelector('svg')
    const rect = svg?.getBoundingClientRect()
    dragSessionRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startVb: { ...viewBox },
      scale: rect ? viewBoxScreenScale(rect, viewBox) : 0,
      moved: false,
      pendingClick,
    }
    hostRef.current?.setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const session = dragSessionRef.current
    if (!session || e.pointerId !== session.pointerId) return
    const dx = e.clientX - session.startClientX
    const dy = e.clientY - session.startClientY
    if (!session.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
      session.moved = true
      setIsDragging(true)
    }
    setViewBox(() =>
      panViewBoxByScreenDelta(session.startVb, initialViewBox, dx, dy, session.scale),
    )
  }

  const endPointer = (e: ReactPointerEvent<HTMLDivElement>): void => {
    activePointers.current.delete(e.pointerId)
    const session = dragSessionRef.current
    if (!session || e.pointerId !== session.pointerId) return
    if (!session.moved && session.pendingClick) {
      onCellTap(session.pendingClick)
    }
    dragSessionRef.current = null
    setIsDragging(false)
    try {
      hostRef.current?.releasePointerCapture?.(e.pointerId)
    } catch {
      /* released */
    }
  }

  return {
    isDragging,
    onPointerDown,
    onPointerMove,
    onPointerUp: endPointer,
    onPointerCancel: endPointer,
  }
}
