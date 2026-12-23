import { useCallback, useMemo, useState } from 'react'
import { getCityCellKind, type CityMapState, type MapPosition } from '@/domain'
import { viewBoxFocusedOnCell } from '../cityMap/cityMapView'
import {
  clampPannedViewBox,
  computeIsoInitialViewBox,
  viewBoxToAttribute,
  zoomViewBoxAtPoint,
  type IsoLayout,
  type ViewBox,
} from '../cityMapIsoLayout'

export interface ViewBoxControls {
  initialViewBox: ViewBox
  viewBox: ViewBox
  setViewBox: (update: (vb: ViewBox) => ViewBox) => void
  focusOnPosition: (position: MapPosition) => void
  resetView: () => void
  zoomBy: (factor: number) => void
}

/**
 * Owns the user's viewBox plus the initial framing it is anchored to.
 * Exposes imperative-style controls used by the toolbar and the diagram handle.
 */
export function useViewBoxControls({
  cityMap,
  width,
  height,
  layout,
}: {
  cityMap: CityMapState
  width: number
  height: number
  layout: IsoLayout
}): ViewBoxControls {
  const initialViewBox = useMemo(
    () => computeIsoInitialViewBox(width, height, (x, y) => getCityCellKind(cityMap, { x, y })),
    [cityMap, width, height],
  )

  // User's view plus the initialViewBox value it is anchored to. The anchor
  // is compared by value: re-renders may rebuild the city map object (HMR,
  // legacy save migration) while the layout stays identical, and that must
  // not throw the user's pan/zoom away. When the city map really changes
  // (regeneration / layout migration), the stale anchor falls back to the
  // new framing — derived during render, no effect needed.
  const initialViewBoxKey = viewBoxToAttribute(initialViewBox)
  const [viewBoxState, setViewBoxState] = useState<{ baseKey: string; view: ViewBox }>(() => ({
    baseKey: initialViewBoxKey,
    view: initialViewBox,
  }))
  const viewBox = viewBoxState.baseKey === initialViewBoxKey ? viewBoxState.view : initialViewBox
  const setViewBox = useCallback(
    (update: (vb: ViewBox) => ViewBox): void => {
      setViewBoxState((s) => ({
        baseKey: initialViewBoxKey,
        view: update(s.baseKey === initialViewBoxKey ? s.view : initialViewBox),
      }))
    },
    [initialViewBox, initialViewBoxKey],
  )

  const focusOnPosition = useCallback(
    (position: MapPosition) => {
      setViewBox((vb) =>
        clampPannedViewBox(viewBoxFocusedOnCell(position, layout, vb), initialViewBox),
      )
    },
    [layout, initialViewBox, setViewBox],
  )

  const resetView = useCallback(() => {
    setViewBox(() => initialViewBox)
  }, [initialViewBox, setViewBox])

  const zoomBy = useCallback(
    (factor: number): void => {
      setViewBox((vb) => zoomViewBoxAtPoint(vb, initialViewBox, factor, 0.5, 0.5))
    },
    [initialViewBox, setViewBox],
  )

  return { initialViewBox, viewBox, setViewBox, focusOnPosition, resetView, zoomBy }
}
