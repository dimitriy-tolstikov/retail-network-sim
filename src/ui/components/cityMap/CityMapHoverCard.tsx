import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { CITY_CELL_LABELS, type CityCellKind, type MapPosition } from '@/domain'
import { formatMoney } from '@/domain/money'
import { placeHoverCard } from './hoverCardPosition'

export interface CityMapHoverCardModel {
  position: MapPosition
  kind: CityCellKind
  populationFactor: number
  demandFactor: number
  competitionFactor: number
  districtLabel?: string
  occupantTitle?: string
  placementHint?: string
  intelLines?: string[]
}

const CARD_WIDTH = 248

export function CityMapHoverCard({
  model,
  pointerX,
  pointerY,
  hostWidth,
  hostHeight,
  liftOffsetY = 0,
}: {
  model: CityMapHoverCardModel
  pointerX: number
  pointerY: number
  hostWidth: number
  hostHeight: number
  /** Extra upward offset in CSS px (scales with map zoom). */
  liftOffsetY?: number
}) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [cardHeight, setCardHeight] = useState(120)

  // Track real card size so clamping follows content changes (same observer
  // pattern as the map host sizing in CityMapDiagram).
  useEffect(() => {
    const el = cardRef.current
    if (!el) return
    const syncHeight = (): void => setCardHeight(el.offsetHeight)
    syncHeight()
    const ro = new ResizeObserver(syncHeight)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const { left, top } = placeHoverCard({
    pointerX,
    pointerY,
    hostWidth,
    hostHeight,
    cardWidth: CARD_WIDTH,
    cardHeight,
    liftOffsetY,
  })
  const style: CSSProperties = {
    left,
    top,
    transform: 'translateY(-100%)',
    width: CARD_WIDTH,
  }

  return (
    <div ref={cardRef} className="city-map-hover-card" style={style} role="status">
      <div className="city-map-hover-card-title">
        {CITY_CELL_LABELS[model.kind]} · ({model.position.x}, {model.position.y})
      </div>
      {model.districtLabel ? (
        <div className="city-map-hover-card-muted">{model.districtLabel}</div>
      ) : null}
      <div className="city-map-hover-card-row">
        <span>Жители ×{model.populationFactor.toFixed(2)}</span>
        <span>
          Спрос <strong>×{model.demandFactor.toFixed(2)}</strong>
        </span>
      </div>
      <div className="city-map-hover-card-row">
        <span>Конкуренция ×{model.competitionFactor.toFixed(2)}</span>
      </div>
      {model.occupantTitle ? (
        <div className="city-map-hover-card-occupant">{model.occupantTitle}</div>
      ) : null}
      {model.placementHint ? (
        <div className="city-map-hover-card-hint">{model.placementHint}</div>
      ) : null}
      {model.intelLines?.map((line) => (
        <div key={line} className="city-map-hover-card-intel">
          {line}
        </div>
      ))}
    </div>
  )
}

export function formatPlacementCostHint(costCents: number): string {
  return `Стоимость размещения: ${formatMoney(costCents)}`
}
