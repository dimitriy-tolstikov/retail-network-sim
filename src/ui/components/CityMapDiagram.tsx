import type { CSSProperties } from 'react'
import { useId, useMemo, useState } from 'react'
import {
  canPlaceGreenfieldStore,
  COMPETITOR_INFLUENCE_RADIUS,
  getCityMap,
  getProximityDemandFactor,
  isUnlockGrantedForIntel,
  type MapPosition,
  type SimulationState,
  type StorePlacement,
} from '@/domain'
import { formatMoney } from '@/domain/money'
import type { CompetitorStore } from '@/domain/types'

const CELL = 36
const PAD = 16

export type CityMapInteractionMode = 'view' | 'pick'

export interface CityMapDiagramProps {
  state: SimulationState
  mode?: CityMapInteractionMode
  selected?: StorePlacement | null
  onSelect?: (placement: StorePlacement) => void
  activeStoreId?: string
  /** In pick mode: only allow selecting empty cells (no acquire). */
  greenfieldOnly?: boolean
  /** In pick mode: only allow acquiring competitor cells. */
  acquireOnly?: boolean
}

type CellOccupant =
  | { kind: 'empty' }
  | { kind: 'player'; storeId: string; name: string }
  | { kind: 'competitor'; rival: CompetitorStore }

function sameCell(a: MapPosition, b: MapPosition): boolean {
  return a.x === b.x && a.y === b.y
}

function demandFactorAtPosition(state: SimulationState, position: MapPosition): number {
  const probe = {
    id: '__probe__',
    name: 'probe',
    stockLots: [],
    position,
  }
  return getProximityDemandFactor(state, probe)
}

export function CityMapDiagram({
  state,
  mode = 'view',
  selected,
  onSelect,
  activeStoreId,
  greenfieldOnly = false,
  acquireOnly = false,
}: CityMapDiagramProps) {
  const patternId = useId().replace(/:/g, '')
  const cityMap = getCityMap(state)
  const width = cityMap.width
  const height = cityMap.height
  const svgW = PAD * 2 + width * CELL
  const svgH = PAD * 2 + height * CELL

  const [hovered, setHovered] = useState<MapPosition | null>(null)
  const showPrices = isUnlockGrantedForIntel(state, 'prices')
  const showTurnover = isUnlockGrantedForIntel(state, 'turnover')

  const occupantGrid = useMemo(() => {
    const grid: CellOccupant[][] = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => ({ kind: 'empty' as const })),
    )
    for (const store of state.stores) {
      if (!store.position) continue
      const { x, y } = store.position
      if (y >= 0 && y < height && x >= 0 && x < width) {
        grid[y]![x] = { kind: 'player', storeId: store.id, name: store.name }
      }
    }
    for (const rival of cityMap.competitors) {
      const { x, y } = rival.position
      if (y >= 0 && y < height && x >= 0 && x < width) {
        grid[y]![x] = { kind: 'competitor', rival }
      }
    }
    return grid
  }, [state.stores, cityMap.competitors, width, height])

  const hintPosition = hovered ?? (selected ? selected.position : null)
  const hintDemand = hintPosition != null ? demandFactorAtPosition(state, hintPosition) : null

  function cellKey(pos: MapPosition): string {
    return `${pos.x},${pos.y}`
  }

  function isSelected(pos: MapPosition): boolean {
    return selected != null && sameCell(selected.position, pos)
  }

  function isHighlighted(pos: MapPosition): boolean {
    const occ = occupantGrid[pos.y]?.[pos.x]
    if (occ?.kind === 'player' && occ.storeId === activeStoreId) return true
    return isSelected(pos)
  }

  function canPickCell(pos: MapPosition): boolean {
    const occ = occupantGrid[pos.y]?.[pos.x]
    if (mode !== 'pick') return false
    if (acquireOnly) {
      return occ?.kind === 'competitor'
    }
    if (greenfieldOnly) {
      return occ?.kind === 'empty' && canPlaceGreenfieldStore(state, pos)
    }
    if (occ?.kind === 'competitor') return true
    if (occ?.kind === 'empty') return canPlaceGreenfieldStore(state, pos)
    return false
  }

  function handleCellClick(pos: MapPosition): void {
    if (mode !== 'pick' || !onSelect) return
    const occ = occupantGrid[pos.y]?.[pos.x]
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
  }

  return (
    <div className="city-map-root" style={cityMapRootStyle} aria-label="Карта города">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        width="100%"
        role="img"
        className="city-map-svg"
        onMouseLeave={() => setHovered(null)}
      >
        <defs>
          <pattern
            id={`city-grid-${patternId}`}
            width={CELL}
            height={CELL}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${CELL} 0 L 0 0 0 ${CELL}`}
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>
        <rect width={svgW} height={svgH} fill="#f8fbfb" />
        <rect
          x={PAD}
          y={PAD}
          width={width * CELL}
          height={height * CELL}
          fill={`url(#city-grid-${patternId})`}
          opacity={0.55}
        />

        {state.stores
          .filter((s) => s.position)
          .map((store) => {
            const pos = store.position!
            const cx = PAD + pos.x * CELL + CELL / 2
            const cy = PAD + pos.y * CELL + CELL / 2
            const r = CELL * 0.32
            const active = store.id === activeStoreId
            const factor = getProximityDemandFactor(state, store)
            return (
              <g key={store.id}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={COMPETITOR_INFLUENCE_RADIUS * (CELL / 2.8)}
                  fill="#0f766e"
                  opacity={0.06}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={active ? '#0f766e' : '#14b8a6'}
                  stroke={active ? '#0b5f59' : '#0f766e'}
                  strokeWidth={active ? 2.5 : 1.5}
                />
                <title>
                  {store.name}
                  {factor < 1 ? ` · спрос ×${factor.toFixed(2)}` : ''}
                </title>
              </g>
            )
          })}

        {cityMap.competitors.map((rival) => {
          const cx = PAD + rival.position.x * CELL + CELL / 2
          const cy = PAD + rival.position.y * CELL + CELL / 2
          return (
            <g key={rival.id}>
              <rect
                x={cx - CELL * 0.28}
                y={cy - CELL * 0.28}
                width={CELL * 0.56}
                height={CELL * 0.56}
                rx={6}
                fill="#fef2f2"
                stroke="#dc2626"
                strokeWidth={1.5}
              />
              <text
                x={cx}
                y={cy + 4}
                textAnchor="middle"
                fontSize={9}
                fill="#991b1b"
                fontFamily="ui-monospace, monospace"
              >
                {rival.brand.slice(0, 3)}
              </text>
              <title>
                {rival.name}
                {showTurnover ? ` · ~${formatMoney(rival.estimatedDailyRevenueCents)}/день` : ''}
              </title>
            </g>
          )
        })}

        {Array.from({ length: height }, (_, y) =>
          Array.from({ length: width }, (_, x) => {
            const pos = { x, y }
            const pickable = canPickCell(pos)
            const selectedCell = isSelected(pos)
            const highlight = isHighlighted(pos)
            const rx = PAD + x * CELL
            const ry = PAD + y * CELL
            return (
              <rect
                key={cellKey(pos)}
                x={rx + 1}
                y={ry + 1}
                width={CELL - 2}
                height={CELL - 2}
                fill={
                  selectedCell
                    ? 'rgba(22, 119, 255, 0.22)'
                    : highlight
                      ? 'rgba(15, 118, 110, 0.18)'
                      : pickable
                        ? 'rgba(22, 119, 255, 0.08)'
                        : 'transparent'
                }
                stroke={selectedCell ? '#1677ff' : pickable ? '#91caff' : 'transparent'}
                strokeWidth={selectedCell ? 2 : 1}
                style={{ cursor: pickable ? 'pointer' : 'default' }}
                onMouseEnter={() => setHovered(pos)}
                onClick={() => handleCellClick(pos)}
                role={pickable ? 'button' : undefined}
                aria-label={
                  pickable
                    ? `Клетка ${x}, ${y}${occupantGrid[y]?.[x]?.kind === 'competitor' ? ', выкуп' : ''}`
                    : undefined
                }
              />
            )
          }),
        )}
      </svg>

      <div className="city-map-legend" style={legendStyle}>
        <span style={legendItemStyle}>
          <span style={{ ...swatchStyle, borderRadius: '50%', background: '#14b8a6' }} />
          Ваши точки
        </span>
        <span style={legendItemStyle}>
          <span style={{ ...swatchStyle, background: '#fef2f2', borderColor: '#dc2626' }} />
          Конкуренты
        </span>
        <span style={legendItemStyle}>
          <span
            style={{
              ...swatchStyle,
              background: 'rgba(22, 119, 255, 0.15)',
              borderColor: '#91caff',
            }}
          />
          Доступно для выбора
        </span>
      </div>

      <div className="city-map-hint" style={hintStyle}>
        {hintPosition != null && hintDemand != null ? (
          <>
            Клетка ({hintPosition.x}, {hintPosition.y}): ожидаемый множитель спроса{' '}
            <strong>×{hintDemand.toFixed(2)}</strong>
            {hintDemand < 0.85 ? ' — высокая конкуренция рядом' : null}
          </>
        ) : (
          <span className="city-map-hint-muted">
            Наведите курсор на клетку, чтобы увидеть влияние близости конкурентов.
          </span>
        )}
      </div>

      {!showPrices ? (
        <p className="city-map-intel-hint" style={intelHintStyle}>
          Цены и оборот конкурентов скрыты — откройте модули разведки в автоматике.
        </p>
      ) : null}
    </div>
  )
}

const diagramBorder: CSSProperties = {
  border: '1px solid #d7e0e6',
  borderRadius: 10,
  padding: 12,
  background: '#f8fbfb',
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
  minHeight: 36,
}

const intelHintStyle: CSSProperties = {
  marginTop: 4,
  marginBottom: 0,
  fontSize: 11,
  color: '#64748b',
}

const cityMapRootStyle = diagramBorder
