import type { CSSProperties } from 'react'
import { CITY_CELL_LABELS, type CityCellKind, type MapPosition } from '@/domain'
import { formatMoney } from '@/domain/money'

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

export function CityMapHoverCard({
  model,
  pointerX,
  pointerY,
  hostWidth,
  liftOffsetY = 0,
}: {
  model: CityMapHoverCardModel
  pointerX: number
  pointerY: number
  hostWidth: number
  /** Extra upward offset in CSS px (scales with map zoom). */
  liftOffsetY?: number
}) {
  const cardW = 248
  const margin = 10
  let left = pointerX - cardW / 2
  const top = pointerY - margin - liftOffsetY
  left = Math.max(margin, Math.min(hostWidth - cardW - margin, left))
  const style: CSSProperties = {
    left,
    top,
    transform: 'translateY(-100%)',
    width: cardW,
  }

  return (
    <div className="city-map-hover-card" style={style} role="status">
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
