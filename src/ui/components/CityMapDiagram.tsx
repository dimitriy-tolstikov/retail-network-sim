import { Checkbox } from 'antd'
import type {
  CSSProperties,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  canPlaceGreenfieldStore,
  CITY_CELL_LABELS,
  cityLayoutVariantLabel,
  getCellCompetitionFactor,
  getCellDemandFactor,
  getCityCellKind,
  getCityMap,
  getPopulationDemandFactor,
  getStorePlacementCostCents,
  isRetailPlacementCell,
  isUnlockGrantedForIntel,
  listCityDistrictLabels,
  NETWORK_EXTRA_STORE_COST_CENTS,
  type MapPosition,
  type SimulationState,
  type StorePlacement,
} from '@/domain'
import { formatMoney } from '@/domain/money'
import {
  buildCityMapScene,
  buildOccupantGrid,
  type CellOccupantKind,
} from '@/ui/components/cityMap/buildCityMapScene'
import { CityMapHoverCard, formatPlacementCostHint } from '@/ui/components/cityMap/CityMapHoverCard'
import { CityMapLayerToolbar } from '@/ui/components/cityMap/CityMapLayerToolbar'
import {
  clientPointToViewBoxFraction,
  normalizeWheelDelta,
  panViewBoxByScreenDelta,
  viewBoxFocusedOnCell,
  viewBoxScreenScale,
  zoomFactorFromWheelDelta,
} from '@/ui/components/cityMap/cityMapView'
import { CityMapWorld, type CellOccupant } from '@/ui/components/cityMap/CityMapWorld'
import type { CityMapLayerMode } from '@/ui/components/cityMap/types'
import {
  clampPannedViewBox,
  competitorLabelTagWidth,
  computeIsoInitialViewBox,
  isoBlockStyleForCell,
  isoBuildingLeaderTarget,
  isoCellsByDepth,
  isoCenterXY,
  isoLayout,
  ISO_PLATE_COLORS,
  isoStackHeight,
  layoutCompetitorLabels,
  viewBoxToAttribute,
  zoomViewBoxAtPoint,
  type CommercialSlotVariant,
  type IsoBlockStyle,
  type ViewBox,
} from './cityMapIsoLayout'

const DRAG_THRESHOLD_PX = 5

export type CityMapInteractionMode = 'view' | 'pick'

export interface CityMapDiagramProps {
  state: SimulationState
  mode?: CityMapInteractionMode
  selected?: StorePlacement | null
  onSelect?: (placement: StorePlacement) => void
  activeStoreId?: string
  onActiveStoreSelect?: (storeId: string) => void
  greenfieldOnly?: boolean
  acquireOnly?: boolean
  compact?: boolean
  showLayerControls?: boolean
}

export interface CityMapDiagramHandle {
  focusOnPosition: (position: MapPosition) => void
  focusOnStore: (storeId: string) => void
}

function occupantFromGrid(
  grid: CellOccupantKind[][],
  x: number,
  y: number,
  state: SimulationState,
): CellOccupant {
  const kind = grid[y]?.[x]
  if (kind === 'player') {
    const store = state.stores.find((s) => s.position?.x === x && s.position?.y === y)
    if (store) return { kind: 'player', storeId: store.id, name: store.name }
  }
  if (kind === 'competitor') {
    const cityMap = getCityMap(state)
    const rival = cityMap.competitors.find((c) => c.position.x === x && c.position.y === y)
    if (rival) return { kind: 'competitor', rival }
  }
  return { kind: 'empty' }
}

function blockAt(
  cityMap: ReturnType<typeof getCityMap>,
  grid: CellOccupantKind[][],
  x: number,
  y: number,
): IsoBlockStyle {
  const kind = getCityCellKind(cityMap, { x, y })
  const occ = grid[y]?.[x] ?? 'empty'
  const variant: CommercialSlotVariant | undefined =
    kind === 'commercial' ? (occ === 'competitor' ? 'competitor' : 'vacant') : undefined
  return isoBlockStyleForCell(kind, x, y, variant ?? 'vacant')
}

function usePrefersFinePointer(): boolean {
  const [fine, setFine] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: fine)').matches : true,
  )
  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)')
    const handler = (): void => setFine(mq.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
  return fine
}

export const CityMapDiagram = forwardRef<CityMapDiagramHandle, CityMapDiagramProps>(
  function CityMapDiagram(
    {
      state,
      mode = 'view',
      selected,
      onSelect,
      activeStoreId,
      onActiveStoreSelect,
      greenfieldOnly = false,
      acquireOnly = false,
      compact = false,
      showLayerControls = true,
    },
    ref,
  ) {
    const patternId = useId().replace(/:/g, '')
    const cityMap = getCityMap(state)
    const width = cityMap.width
    const height = cityMap.height
    const layout = useMemo(() => isoLayout(), [])
    const prefersFinePointer = usePrefersFinePointer()
    const [layerMode, setLayerMode] = useState<CityMapLayerMode>('districts')
    const [showCompetitorLabels, setShowCompetitorLabels] = useState(true)
    const [showBuildingHeights, setShowBuildingHeights] = useState(true)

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
    const [isDragging, setIsDragging] = useState(false)
    const hostRef = useRef<HTMLDivElement>(null)
    const pinchSession = useRef<{ distance: number } | null>(null)
    const activePointers = useRef<Set<number>>(new Set())
    const dragSession = useRef<{
      pointerId: number
      startClientX: number
      startClientY: number
      startVb: ViewBox
      /** CSS px per user unit at drag start (uniform, letterbox aware). */
      scale: number
      moved: boolean
      pendingClick: MapPosition | null
    } | null>(null)

    const [hovered, setHovered] = useState<MapPosition | null>(null)
    const [hoverPointer, setHoverPointer] = useState<{ x: number; y: number } | null>(null)
    const [hostWidth, setHostWidth] = useState(320)
    const [hostHeight, setHostHeight] = useState(240)

    const showPrices = isUnlockGrantedForIntel(state, 'prices')
    const showTurnover = isUnlockGrantedForIntel(state, 'turnover')

    const depthCells = useMemo(() => isoCellsByDepth(width, height), [width, height])
    const occupantKindGrid = useMemo(() => buildOccupantGrid(state, cityMap), [state, cityMap])
    const occupantGrid = useMemo(() => {
      const grid: CellOccupant[][] = Array.from({ length: height }, () =>
        Array.from({ length: width }, () => ({ kind: 'empty' as const })),
      )
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          grid[y]![x] = occupantFromGrid(occupantKindGrid, x, y, state)
        }
      }
      return grid
    }, [occupantKindGrid, state, height, width])

    const scene = useMemo(
      () => buildCityMapScene(state, cityMap, layerMode, occupantKindGrid, depthCells),
      [state, cityMap, layerMode, occupantKindGrid, depthCells],
    )

    const districtLabels = useMemo(() => listCityDistrictLabels(cityMap), [cityMap])
    const variantLabel = cityMap.layoutVariant
      ? cityLayoutVariantLabel(cityMap.layoutVariant)
      : undefined

    const focusOnPosition = useCallback(
      (position: MapPosition) => {
        setViewBox((vb) =>
          clampPannedViewBox(viewBoxFocusedOnCell(position, layout, vb), initialViewBox),
        )
      },
      [layout, initialViewBox, setViewBox],
    )

    useImperativeHandle(
      ref,
      () => ({
        focusOnPosition,
        focusOnStore: (storeId: string) => {
          const store = state.stores.find((s) => s.id === storeId)
          if (store?.position) {
            focusOnPosition(store.position)
          }
        },
      }),
      [focusOnPosition, state.stores],
    )

    const hintPosition = hovered ?? (selected ? selected.position : null)

    const hoverCardModel = useMemo(() => {
      if (!hintPosition) return null
      const kind = getCityCellKind(cityMap, hintPosition)
      const occ = occupantGrid[hintPosition.y]?.[hintPosition.x]
      const population = getPopulationDemandFactor(cityMap, hintPosition)
      const demandFactor = getCellDemandFactor(state, hintPosition)
      const competitionFactor = getCellCompetitionFactor(state, hintPosition)

      let placementHint: string | undefined
      if (mode === 'pick' || isRetailPlacementCell(kind)) {
        if (occ?.kind === 'empty' && canPlaceGreenfieldStore(state, hintPosition)) {
          placementHint = formatPlacementCostHint(
            getStorePlacementCostCents('greenfield', undefined, cityMap),
          )
        } else if (occ?.kind === 'competitor') {
          placementHint = formatPlacementCostHint(
            getStorePlacementCostCents('acquire', occ.rival.id, cityMap) +
              (state.stage === 'network' ? NETWORK_EXTRA_STORE_COST_CENTS : 0),
          )
        }
      }

      const intelLines: string[] = []
      if (occ?.kind === 'competitor') {
        if (showTurnover) {
          intelLines.push(
            `Разведка · оборот ~${formatMoney(occ.rival.estimatedDailyRevenueCents)}/день`,
          )
        }
        if (showPrices) {
          const sample = state.catalog[0]
          if (sample) {
            const tag = occ.rival.priceCents[sample.id] ?? sample.priceCents
            intelLines.push(`Разведка · ${sample.name}: ${formatMoney(tag)}`)
          }
        }
      }

      const district = districtLabels.find(
        (d) =>
          Math.abs(d.position.x - hintPosition.x) <= 2 &&
          Math.abs(d.position.y - hintPosition.y) <= 2,
      )

      return {
        position: hintPosition,
        kind,
        populationFactor: population,
        demandFactor,
        competitionFactor,
        districtLabel: district?.label,
        occupantTitle:
          occ?.kind === 'player'
            ? occ.name
            : occ?.kind === 'competitor'
              ? occ.rival.name
              : undefined,
        placementHint,
        intelLines,
      }
    }, [cityMap, districtLabels, hintPosition, mode, occupantGrid, showPrices, showTurnover, state])

    const onHoverCell = useCallback((pos: MapPosition, e: ReactMouseEvent<SVGPolygonElement>) => {
      // While panning/pinching the hover probe would only add renders.
      if (dragSession.current) return
      setHovered((prev) => (prev && prev.x === pos.x && prev.y === pos.y ? prev : pos))
      const host = hostRef.current
      if (!host) return
      const rect = host.getBoundingClientRect()
      setHoverPointer({ x: e.clientX - rect.left, y: e.clientY - rect.top })
    }, [])

    const onLeaveCell = useCallback(() => {
      setHoverPointer(null)
    }, [])

    const handleCellAction = useCallback(
      (pos: MapPosition): void => {
        const occ = occupantGrid[pos.y]?.[pos.x]
        if (mode === 'view' && occ?.kind === 'player' && onActiveStoreSelect) {
          onActiveStoreSelect(occ.storeId)
          return
        }
        if (mode === 'view') {
          // Touch tap (no hover events): reveal cell info in the bottom hint.
          setHovered(pos)
          return
        }
        if (mode !== 'pick' || !onSelect) return
        if (greenfieldOnly) {
          if (occ?.kind !== 'empty' || !canPlaceGreenfieldStore(state, pos)) return
          onSelect({ position: pos, mode: 'greenfield' })
          return
        }
        if (occ?.kind === 'competitor') {
          onSelect({
            position: { ...pos },
            mode: 'acquire',
            competitorId: occ.rival.id,
          })
          return
        }
        if (occ?.kind === 'empty' && canPlaceGreenfieldStore(state, pos)) {
          onSelect({ position: pos, mode: 'greenfield' })
        }
      },
      [greenfieldOnly, mode, occupantGrid, onActiveStoreSelect, onSelect, state],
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

    const onHostPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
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
      dragSession.current = {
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

    const onHostPointerMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
      const session = dragSession.current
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

    const endHostPointer = (e: ReactPointerEvent<HTMLDivElement>): void => {
      activePointers.current.delete(e.pointerId)
      const session = dragSession.current
      if (!session || e.pointerId !== session.pointerId) return
      if (!session.moved && session.pendingClick) {
        handleCellAction(session.pendingClick)
      }
      dragSession.current = null
      setIsDragging(false)
      try {
        hostRef.current?.releasePointerCapture?.(e.pointerId)
      } catch {
        /* released */
      }
    }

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
      [initialViewBox, setViewBox],
    )

    useEffect(() => {
      const host = hostRef.current
      if (!host) return
      const syncHostSize = (): void => {
        const rect = host.getBoundingClientRect()
        setHostWidth(rect.width)
        setHostHeight(rect.height)
      }
      const ro = new ResizeObserver(syncHostSize)
      ro.observe(host)
      syncHostSize()
      return () => ro.disconnect()
    }, [])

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
        dragSession.current = null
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
    }, [applyZoomAtClientPoint, initialViewBox])

    const playerStoreByCell = useMemo(() => {
      const map = new Map<string, (typeof state.stores)[number]>()
      for (const store of state.stores) {
        if (!store.position) continue
        map.set(`${store.position.x},${store.position.y}`, store)
      }
      return map
    }, [state.stores])

    const competitorMarkerOverlays = useMemo(() => {
      const items = cityMap.competitors.map((rival) => ({
        pos: rival.position,
        rival,
        block: blockAt(cityMap, occupantKindGrid, rival.position.x, rival.position.y),
      }))
      items.sort((a, b) => a.pos.x + a.pos.y - (b.pos.x + b.pos.y) || a.pos.x - b.pos.x)
      return items
    }, [cityMap, occupantKindGrid])

    const competitorLabelById = useMemo(() => {
      const anchors = cityMap.competitors.map((rival) => {
        const { cx, cy } = isoCenterXY(rival.position.x, rival.position.y, layout)
        const block = blockAt(cityMap, occupantKindGrid, rival.position.x, rival.position.y)
        const lift = showBuildingHeights ? isoStackHeight(block) + 14 : 10
        const target = isoBuildingLeaderTarget(cx, cy, layout, block.building)
        return {
          id: rival.id,
          anchorX: cx,
          anchorY: cy - lift,
          targetX: target.x,
          targetY: target.y,
          tagW: competitorLabelTagWidth(rival.name),
        }
      })
      anchors.sort((a, b) => a.anchorX + a.anchorY - (b.anchorX + b.anchorY))
      return new Map(layoutCompetitorLabels(anchors).map((p) => [p.id, p]))
    }, [cityMap, layout, occupantKindGrid, showBuildingHeights])

    return (
      <div
        className="city-map-root"
        style={{ ...cityMapRootStyle, ...(compact ? { padding: 8 } : {}) }}
        aria-label="Карта города"
      >
        <div
          ref={hostRef}
          className={
            isDragging ? 'city-map-iso-host city-map-iso-host--dragging' : 'city-map-iso-host'
          }
          onPointerDown={onHostPointerDown}
          onPointerMove={onHostPointerMove}
          onPointerUp={endHostPointer}
          onPointerCancel={endHostPointer}
          onMouseLeave={() => {
            setHovered(null)
            setHoverPointer(null)
          }}
        >
          <div className="city-map-iso-toolbar">
            {showLayerControls ? (
              <CityMapLayerToolbar
                layer={layerMode}
                onLayerChange={setLayerMode}
                layoutVariantLabel={variantLabel}
              />
            ) : null}
            <span className="city-map-iso-toolbar-hint">Перетащите · колёсико или щипок — зум</span>
            <button type="button" aria-label="Отдалить карту" onClick={() => zoomBy(1.25)}>
              −
            </button>
            <button type="button" aria-label="Приблизить карту" onClick={() => zoomBy(0.8)}>
              +
            </button>
            <button type="button" onClick={resetView} onPointerDown={(e) => e.stopPropagation()}>
              Сбросить вид
            </button>
          </div>

          {prefersFinePointer && !isDragging && hoverCardModel && hoverPointer ? (
            <CityMapHoverCard
              model={hoverCardModel}
              pointerX={hoverPointer.x}
              pointerY={hoverPointer.y}
              hostWidth={hostWidth}
              hostHeight={hostHeight}
            />
          ) : null}

          <svg
            viewBox={viewBoxToAttribute(viewBox)}
            width="100%"
            role="img"
            className={
              compact
                ? 'city-map-svg city-map-svg--compact city-map-svg--iso'
                : 'city-map-svg city-map-svg--iso'
            }
            aria-label="Изометрическая карта города"
          >
            <defs>
              <linearGradient id={`iso-sky-${patternId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7ec8e3" />
                <stop offset="45%" stopColor="#87ceeb" />
                <stop offset="100%" stopColor="#b8e2f4" />
              </linearGradient>
              <radialGradient id={`iso-haze-${patternId}`} cx="50%" cy="28%" r="72%">
                <stop offset="0%" stopColor="rgba(255, 255, 255, 0.35)" />
                <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
              </radialGradient>
              <marker
                id={`iso-rival-arrow-${patternId}`}
                markerUnits="userSpaceOnUse"
                orient="auto"
                markerWidth={3}
                markerHeight={3}
                refX={2.6}
                refY={1.5}
                viewBox="0 0 3 3"
              >
                <path d="M0 0 L3 1.5 L0 3 Z" fill="#ea580c" fillOpacity={0.9} />
              </marker>
            </defs>
            <rect
              x={viewBox.x}
              y={viewBox.y}
              width={viewBox.w}
              height={viewBox.h}
              fill={`url(#iso-sky-${patternId})`}
            />
            <rect
              x={viewBox.x}
              y={viewBox.y}
              width={viewBox.w}
              height={viewBox.h}
              fill={`url(#iso-haze-${patternId})`}
              pointerEvents="none"
            />
            <CityMapWorld
              state={state}
              cityMap={cityMap}
              layout={layout}
              scene={scene}
              occupantGrid={occupantGrid}
              playerStoreByCell={playerStoreByCell}
              districtLabels={districtLabels}
              competitorMarkers={competitorMarkerOverlays}
              competitorLabelById={competitorLabelById}
              showCompetitorLabels={showCompetitorLabels}
              showBuildingHeights={showBuildingHeights}
              showTurnover={showTurnover}
              heatLayer={layerMode !== 'districts'}
              hovered={hovered}
              selected={selected}
              activeStoreId={activeStoreId}
              mode={mode}
              greenfieldOnly={greenfieldOnly}
              acquireOnly={acquireOnly}
              patternId={patternId}
              onCellAction={handleCellAction}
              onHoverCell={onHoverCell}
              onLeaveCell={onLeaveCell}
            />
          </svg>
        </div>

        <div className="city-map-legend" style={legendStyle}>
          <span style={legendItemStyle}>
            <span style={{ ...swatchStyle, borderRadius: '50%', background: '#14b8a6' }} />
            Ваши магазины
          </span>
          <span style={legendItemStyle}>
            <span style={{ ...swatchStyle, background: '#fde047', borderColor: '#ca8a04' }} />
            Свободное помещение
          </span>
          <span style={legendItemStyle}>
            <span style={{ ...swatchStyle, background: '#fdba74', borderColor: '#ea580c' }} />
            Конкуренты
          </span>
          <span style={legendItemStyle}>
            <span style={{ ...swatchStyle, background: ISO_PLATE_COLORS.residential_high }} />
            Плотная застройка
          </span>
          <span style={legendItemStyle}>
            <span style={{ ...swatchStyle, background: ISO_PLATE_COLORS.street }} />
            Улицы
          </span>
        </div>

        <div className="city-map-display-options" style={displayOptionsStyle}>
          <Checkbox
            checked={showCompetitorLabels}
            onChange={(e) => setShowCompetitorLabels(e.target.checked)}
          >
            Подписи конкурентов
          </Checkbox>
          <Checkbox
            checked={showBuildingHeights}
            onChange={(e) => setShowBuildingHeights(e.target.checked)}
          >
            Высота зданий
          </Checkbox>
        </div>

        <div className="city-map-hint" style={hintStyle}>
          {prefersFinePointer ? (
            <span className="city-map-hint-muted">
              Слои: районы, спрос, конкуренция. На ПК подсказка следует за курсором. Клик по своей
              точке выбирает её для операций.
            </span>
          ) : hintPosition != null && hoverCardModel ? (
            <>
              {CITY_CELL_LABELS[hoverCardModel.kind]} ({hintPosition.x}, {hintPosition.y}): жители ×
              {hoverCardModel.populationFactor.toFixed(2)}, спрос{' '}
              <strong>×{hoverCardModel.demandFactor.toFixed(2)}</strong>
            </>
          ) : (
            <span className="city-map-hint-muted">
              Изометрия: перетащите карту, зум — колёсико, кнопки или щипок. Клик по клетке покажет
              подсказку.
            </span>
          )}
        </div>

        {!showPrices && !showTurnover ? (
          <p className="city-map-intel-hint" style={intelHintStyle}>
            Оборот и цены конкурентов на карте — откройте модули разведки в автоматике.
          </p>
        ) : null}
      </div>
    )
  },
)

const diagramBorder: CSSProperties = {
  border: '1px solid #d7e0e6',
  borderRadius: 10,
  padding: 12,
  background: '#f8fbfb',
}

const displayOptionsStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px 20px',
  marginTop: 10,
  fontSize: 12,
}

const legendStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '12px 16px',
  marginTop: 10,
  fontSize: 12,
  color: '#475569',
}

const legendItemStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
}

const swatchStyle: CSSProperties = {
  width: 14,
  height: 14,
  border: '1.5px solid #94a3b8',
  borderRadius: 4,
  flexShrink: 0,
}

const hintStyle: CSSProperties = {
  marginTop: 8,
  fontSize: 12,
  color: '#334155',
  minHeight: 40,
}

const intelHintStyle: CSSProperties = {
  marginTop: 4,
  marginBottom: 0,
  fontSize: 11,
  color: '#64748b',
}

const cityMapRootStyle = diagramBorder
