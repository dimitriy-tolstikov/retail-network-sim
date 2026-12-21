import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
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
  getProximityDemandFactor,
  getStorePlacementCostCents,
  isRetailPlacementCell,
  isUnlockGrantedForIntel,
  listCityDistrictLabels,
  NETWORK_EXTRA_STORE_COST_CENTS,
  type CityCellKind,
  type MapPosition,
  type SimulationState,
  type StorePlacement,
} from '@/domain'
import { formatMoney } from '@/domain/money'
import type { CompetitorStore } from '@/domain/types'
import {
  buildCityMapScene,
  buildOccupantGrid,
  type CellOccupantKind,
} from '@/ui/components/cityMap/buildCityMapScene'
import { CityMapHoverCard, formatPlacementCostHint } from '@/ui/components/cityMap/CityMapHoverCard'
import { CityMapLayerToolbar } from '@/ui/components/cityMap/CityMapLayerToolbar'
import { viewBoxFocusedOnCell } from '@/ui/components/cityMap/cityMapView'
import { IsoCellTerrain, IsoStallKiosk } from '@/ui/components/cityMap/IsoPrimitives'
import type { CityMapLayerMode } from '@/ui/components/cityMap/types'
import {
  COMPETITOR_LEADER_STROKE,
  COMPETITOR_TAG_H,
  COMPETITOR_TAG_STROKE,
  COMPETITOR_TAG_W,
  computeIsoInitialViewBox,
  isoBlockStyleForCell,
  isoBuildingLeaderTarget,
  isoBuildingTopPolygon,
  isoCellsByDepth,
  isoCenterXY,
  isoFootprintPoints,
  isoLayout,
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

type CellOccupant =
  | { kind: 'empty' }
  | { kind: 'player'; storeId: string; name: string }
  | { kind: 'competitor'; rival: CompetitorStore }

const CELL_FILL: Record<CityCellKind, string> = {
  void: '#9dd4eb',
  street: '#94a3b8',
  park: '#86efac',
  residential_low: '#e8edf2',
  residential_mid: '#dce4ec',
  residential_high: '#c8d4e0',
  commercial: '#fefce8',
}

const VACANT_RETAIL_STROKE = '#ca8a04'
const VACANT_RETAIL_FILL = 'rgba(234, 179, 8, 0.22)'
const COMPETITOR_RETAIL_STROKE = '#ea580c'
const COMPETITOR_RETAIL_FILL = 'rgba(249, 115, 22, 0.28)'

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

function isStallMarker(
  state: SimulationState,
  cityMap: ReturnType<typeof getCityMap>,
  position: MapPosition,
): boolean {
  if (state.stage === 'stall') return true
  return getCityCellKind(cityMap, position) !== 'commercial'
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

    const initialViewBox = useMemo(
      () => computeIsoInitialViewBox(width, height, (x, y) => getCityCellKind(cityMap, { x, y })),
      [cityMap, width, height],
    )

    const [viewBox, setViewBox] = useState<ViewBox>(() => ({ ...initialViewBox }))
    const [isDragging, setIsDragging] = useState(false)
    const hostRef = useRef<HTMLDivElement>(null)
    const pinchSession = useRef<{ distance: number } | null>(null)
    const dragSession = useRef<{
      pointerId: number
      startClientX: number
      startClientY: number
      startVb: ViewBox
      moved: boolean
      pendingClick: MapPosition | null
    } | null>(null)

    const [hovered, setHovered] = useState<MapPosition | null>(null)
    const [hoverPointer, setHoverPointer] = useState<{ x: number; y: number } | null>(null)
    const [hostWidth, setHostWidth] = useState(320)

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
        setViewBox((vb) => viewBoxFocusedOnCell(position, layout, vb))
      },
      [layout],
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

    function cellKey(pos: MapPosition): string {
      return `${pos.x},${pos.y}`
    }

    function isSelected(pos: MapPosition): boolean {
      return selected != null && selected.position.x === pos.x && selected.position.y === pos.y
    }

    function isHighlighted(pos: MapPosition): boolean {
      const occ = occupantGrid[pos.y]?.[pos.x]
      if (occ?.kind === 'player' && occ.storeId === activeStoreId) return true
      return isSelected(pos)
    }

    function canPickCell(pos: MapPosition): boolean {
      const occ = occupantGrid[pos.y]?.[pos.x]
      if (mode !== 'pick') return false
      if (acquireOnly) return occ?.kind === 'competitor'
      if (greenfieldOnly) {
        return occ?.kind === 'empty' && canPlaceGreenfieldStore(state, pos)
      }
      if (occ?.kind === 'competitor') return true
      if (occ?.kind === 'empty') return canPlaceGreenfieldStore(state, pos)
      return false
    }

    const handleCellAction = useCallback(
      (pos: MapPosition): void => {
        const occ = occupantGrid[pos.y]?.[pos.x]
        if (mode === 'view' && occ?.kind === 'player' && onActiveStoreSelect) {
          onActiveStoreSelect(occ.storeId)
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
      setViewBox({ ...initialViewBox })
    }, [initialViewBox])

    const onHostPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
      if (e.button !== 0) return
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
      dragSession.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startVb: { ...viewBox },
        moved: false,
        pendingClick,
      }
      hostRef.current?.setPointerCapture(e.pointerId)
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
      const host = hostRef.current
      const svg = host?.querySelector('svg')
      const rect = svg?.getBoundingClientRect()
      if (!rect) return
      const scaleX = session.startVb.w / rect.width
      const scaleY = session.startVb.h / rect.height
      setViewBox({
        ...session.startVb,
        x: session.startVb.x - dx * scaleX,
        y: session.startVb.y - dy * scaleY,
      })
    }

    const endHostPointer = (e: ReactPointerEvent<HTMLDivElement>): void => {
      const session = dragSession.current
      if (!session || e.pointerId !== session.pointerId) return
      if (!session.moved && session.pendingClick) {
        handleCellAction(session.pendingClick)
      }
      dragSession.current = null
      setIsDragging(false)
      try {
        hostRef.current?.releasePointerCapture(e.pointerId)
      } catch {
        /* released */
      }
    }

    const applyZoomAtClientPoint = useCallback(
      (clientX: number, clientY: number, factor: number): void => {
        const svg = hostRef.current?.querySelector('svg')
        const rect = svg?.getBoundingClientRect()
        if (!rect) return
        const mx = (clientX - rect.left) / rect.width
        const my = (clientY - rect.top) / rect.height
        setViewBox((vb) => zoomViewBoxAtPoint(vb, initialViewBox, factor, mx, my))
      },
      [initialViewBox],
    )

    useEffect(() => {
      const host = hostRef.current
      if (!host) return
      const ro = new ResizeObserver(() => {
        setHostWidth(host.getBoundingClientRect().width)
      })
      ro.observe(host)
      setHostWidth(host.getBoundingClientRect().width)
      return () => ro.disconnect()
    }, [])

    useEffect(() => {
      const host = hostRef.current
      if (!host) return
      const onWheel = (e: WheelEvent): void => {
        e.preventDefault()
        e.stopPropagation()
        const factor = e.deltaY > 0 ? 1.12 : 0.9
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

    const markerOverlays = useMemo(() => {
      const items: Array<
        | { kind: 'player'; pos: MapPosition; storeId: string; name: string }
        | { kind: 'competitor'; pos: MapPosition; rival: CompetitorStore }
      > = []
      for (const store of state.stores) {
        if (!store.position) continue
        items.push({
          kind: 'player',
          pos: store.position,
          storeId: store.id,
          name: store.name,
        })
      }
      for (const rival of cityMap.competitors) {
        items.push({ kind: 'competitor', pos: rival.position, rival })
      }
      items.sort((a, b) => a.pos.x + a.pos.y - (b.pos.x + b.pos.y) || a.pos.x - b.pos.x)
      return items
    }, [state.stores, cityMap.competitors])

    const competitorLabelById = useMemo(() => {
      const anchors = cityMap.competitors.map((rival) => {
        const { cx, cy } = isoCenterXY(rival.position.x, rival.position.y, layout)
        const block = blockAt(cityMap, occupantKindGrid, rival.position.x, rival.position.y)
        const lift = isoStackHeight(block) + 14
        const target = isoBuildingLeaderTarget(cx, cy, layout, block.building)
        return {
          id: rival.id,
          anchorX: cx,
          anchorY: cy - lift,
          targetX: target.x,
          targetY: target.y,
        }
      })
      anchors.sort((a, b) => a.anchorX + a.anchorY - (b.anchorX + b.anchorY))
      return new Map(layoutCompetitorLabels(anchors).map((p) => [p.id, p]))
    }, [cityMap, layout, occupantKindGrid])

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
            <button type="button" onClick={resetView} onPointerDown={(e) => e.stopPropagation()}>
              Сбросить вид
            </button>
          </div>

          {prefersFinePointer && hoverCardModel && hoverPointer ? (
            <CityMapHoverCard
              model={hoverCardModel}
              pointerX={hoverPointer.x}
              pointerY={hoverPointer.y}
              hostWidth={hostWidth}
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
                <path d="M0 0 L3 1.5 L0 3 Z" fill="#dc2626" fillOpacity={0.75} />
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
            <g className="city-map-iso-world">
              {scene.cells.map((cell) => {
                const { cx, cy } = isoCenterXY(cell.x, cell.y, layout)
                return (
                  <IsoCellTerrain
                    key={cellKey({ x: cell.x, y: cell.y })}
                    cx={cx}
                    cy={cy}
                    layout={layout}
                    plateFill={cell.block.plate}
                    building={cell.block.building}
                    kind={cell.kind}
                    touchesWater={cell.touchesWater}
                    isMainAvenue={cell.isMainAvenue}
                    overlayFill={cell.overlayFill}
                  />
                )
              })}

              {districtLabels.map((district) => {
                const { cx, cy } = isoCenterXY(district.position.x, district.position.y, layout)
                return (
                  <text
                    key={district.label}
                    x={cx}
                    y={cy - 6}
                    textAnchor="middle"
                    fontSize={6}
                    fill="rgba(15,23,42,0.55)"
                    fontWeight={600}
                    pointerEvents="none"
                    fontFamily="ui-sans-serif, system-ui"
                  >
                    {district.label}
                  </text>
                )
              })}

              {markerOverlays.map((item) => {
                const { cx, cy } = isoCenterXY(item.pos.x, item.pos.y, layout)
                const block = blockAt(cityMap, occupantKindGrid, item.pos.x, item.pos.y)
                const lift = block.building ? isoStackHeight(block) + 14 : 10
                if (item.kind === 'player') {
                  const active = item.storeId === activeStoreId
                  const store = state.stores.find((s) => s.id === item.storeId)
                  const factor = store ? getProximityDemandFactor(state, store) : 1
                  const stall = isStallMarker(state, cityMap, item.pos)
                  return (
                    <g
                      key={item.storeId}
                      data-cell-x={item.pos.x}
                      data-cell-y={item.pos.y}
                      style={{ cursor: onActiveStoreSelect ? 'pointer' : undefined }}
                    >
                      {stall ? (
                        <IsoStallKiosk cx={cx} cy={cy} layout={layout} active={active} />
                      ) : null}
                      {!stall ? (
                        <>
                          <circle
                            cx={cx}
                            cy={cy - lift}
                            r={11}
                            fill="#ffffff"
                            stroke={active ? '#0b5f59' : '#0f766e'}
                            strokeWidth={active ? 2.5 : 2}
                          />
                          <circle
                            cx={cx}
                            cy={cy - lift}
                            r={8}
                            fill={active ? '#0f766e' : '#14b8a6'}
                          />
                        </>
                      ) : null}
                      <text
                        x={cx}
                        y={(stall ? cy - 10 : cy - lift) + 3}
                        textAnchor="middle"
                        fontSize={7}
                        fill="#fff"
                        fontWeight={700}
                        fontFamily="ui-sans-serif, system-ui"
                        pointerEvents="none"
                      >
                        ВЫ
                      </text>
                      <title>
                        {item.name}
                        {factor < 1 ? ` · спрос ×${factor.toFixed(2)}` : ''}
                      </title>
                    </g>
                  )
                }
                const rival = item.rival
                const leaderTarget = isoBuildingLeaderTarget(cx, cy, layout, block.building)
                const fallbackLabelY = cy - lift - COMPETITOR_TAG_H + 1
                const label = competitorLabelById.get(rival.id) ?? {
                  anchorX: cx,
                  anchorY: cy - lift,
                  labelX: cx - COMPETITOR_TAG_W / 2,
                  labelY: fallbackLabelY,
                  offsetX: 0,
                  offsetY: 0,
                  leaderFromX: cx,
                  leaderFromY: fallbackLabelY + COMPETITOR_TAG_H,
                  leaderToX: leaderTarget.x,
                  leaderToY: leaderTarget.y,
                }
                const tagW = COMPETITOR_TAG_W
                const tagH = COMPETITOR_TAG_H
                const labelCx = label.labelX + tagW / 2
                return (
                  <g key={rival.id} data-cell-x={item.pos.x} data-cell-y={item.pos.y}>
                    <line
                      x1={label.leaderFromX}
                      y1={label.leaderFromY}
                      x2={label.leaderToX}
                      y2={label.leaderToY}
                      stroke="#dc2626"
                      strokeWidth={COMPETITOR_LEADER_STROKE}
                      strokeOpacity={0.7}
                      markerEnd={`url(#iso-rival-arrow-${patternId})`}
                      pointerEvents="none"
                    />
                    <rect
                      x={label.labelX}
                      y={label.labelY}
                      width={tagW}
                      height={tagH}
                      rx={3}
                      fill="#fef2f2"
                      stroke="#dc2626"
                      strokeWidth={COMPETITOR_TAG_STROKE}
                    />
                    <text
                      x={labelCx}
                      y={label.labelY + tagH - 2.5}
                      textAnchor="middle"
                      fontSize={4.5}
                      fill="#991b1b"
                      fontFamily="ui-monospace, monospace"
                      pointerEvents="none"
                    >
                      {rival.brand.slice(0, 3)}
                    </text>
                    {showTurnover ? (
                      <text
                        x={labelCx}
                        y={label.labelY - 2}
                        textAnchor="middle"
                        fontSize={3.8}
                        fill="#b91c1c"
                        fontFamily="ui-monospace, monospace"
                        pointerEvents="none"
                      >
                        {formatMoney(rival.estimatedDailyRevenueCents)}
                      </text>
                    ) : null}
                    <title>
                      {rival.name}
                      {showTurnover
                        ? ` · ~${formatMoney(rival.estimatedDailyRevenueCents)}/день`
                        : ''}
                    </title>
                  </g>
                )
              })}

              {selected && mode === 'pick'
                ? (() => {
                    const pos = selected.position
                    const kind = getCityCellKind(cityMap, pos)
                    const style = blockAt(cityMap, occupantKindGrid, pos.x, pos.y)
                    if (!style.building || !isRetailPlacementCell(kind)) return null
                    const { cx, cy } = isoCenterXY(pos.x, pos.y, layout)
                    const occ = occupantGrid[pos.y]?.[pos.x]
                    const isRival = occ?.kind === 'competitor'
                    return (
                      <polygon
                        points={isoBuildingTopPolygon(cx, cy, layout, style.building)}
                        fill={isRival ? COMPETITOR_RETAIL_FILL : VACANT_RETAIL_FILL}
                        stroke={isRival ? COMPETITOR_RETAIL_STROKE : VACANT_RETAIL_STROKE}
                        strokeWidth={2}
                        pointerEvents="none"
                      />
                    )
                  })()
                : null}

              {depthCells.map(({ x, y }) => {
                const pos = { x, y }
                const kind = getCityCellKind(cityMap, pos)
                if (kind === 'void') return null
                const { cx, cy } = isoCenterXY(x, y, layout)
                const pickable = canPickCell(pos)
                const selectedCell = isSelected(pos)
                const highlight = isHighlighted(pos)
                const occ = occupantGrid[y]?.[x]
                const retailVacant = isRetailPlacementCell(kind) && occ?.kind === 'empty'
                const retailRival = isRetailPlacementCell(kind) && occ?.kind === 'competitor'
                const block = blockAt(cityMap, occupantKindGrid, x, y)

                let overlayFill = 'transparent'
                let overlayStroke = 'transparent'
                let strokeWidth = 1
                if (selectedCell) {
                  overlayFill = 'rgba(22, 119, 255, 0.28)'
                  overlayStroke = '#1677ff'
                  strokeWidth = 2
                } else if (highlight) {
                  overlayFill = 'rgba(15, 118, 110, 0.22)'
                } else if (pickable) {
                  if (retailVacant) {
                    overlayFill = VACANT_RETAIL_FILL
                    overlayStroke = VACANT_RETAIL_STROKE
                    strokeWidth = 1.5
                  } else if (retailRival) {
                    overlayFill = COMPETITOR_RETAIL_FILL
                    overlayStroke = COMPETITOR_RETAIL_STROKE
                    strokeWidth = 1.5
                  } else {
                    overlayFill = 'rgba(22, 119, 255, 0.1)'
                    overlayStroke = '#91caff'
                    strokeWidth = 1
                  }
                }

                const useBuildingHit =
                  block.building != null &&
                  (pickable || selectedCell || highlight || mode === 'pick')
                const points =
                  useBuildingHit && block.building
                    ? isoBuildingTopPolygon(cx, cy, layout, block.building)
                    : isoFootprintPoints(cx, cy, layout)

                return (
                  <polygon
                    key={`hit-${cellKey(pos)}`}
                    data-cell-x={x}
                    data-cell-y={y}
                    points={points}
                    fill={overlayFill}
                    stroke={overlayStroke}
                    strokeWidth={strokeWidth}
                    style={{
                      cursor:
                        pickable || (mode === 'view' && occupantGrid[y]?.[x]?.kind === 'player')
                          ? 'pointer'
                          : 'default',
                    }}
                    onMouseEnter={() => setHovered(pos)}
                    onMouseMove={(e) => {
                      const host = hostRef.current
                      if (!host) return
                      const rect = host.getBoundingClientRect()
                      setHovered(pos)
                      setHoverPointer({
                        x: e.clientX - rect.left,
                        y: e.clientY - rect.top,
                      })
                    }}
                    onMouseLeave={() => {
                      setHoverPointer(null)
                    }}
                    role={pickable ? 'button' : undefined}
                    aria-label={
                      pickable
                        ? `${CITY_CELL_LABELS[kind]}${occupantGrid[y]?.[x]?.kind === 'competitor' ? ', выкуп' : ', аренда помещения'}`
                        : undefined
                    }
                  />
                )
              })}
            </g>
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
            <span style={{ ...swatchStyle, background: CELL_FILL.residential_high }} />
            Плотная застройка
          </span>
          <span style={legendItemStyle}>
            <span style={{ ...swatchStyle, background: CELL_FILL.street }} />
            Улицы
          </span>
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
              Изометрия: перетащите карту, зум — колёсико или щипок. Наведите на клетку для
              подсказки.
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
  border: '1px solid #5eb3d9',
  borderRadius: 10,
  padding: 12,
  background: 'linear-gradient(180deg, #9dd4eb 0%, #b8e2f4 100%)',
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
