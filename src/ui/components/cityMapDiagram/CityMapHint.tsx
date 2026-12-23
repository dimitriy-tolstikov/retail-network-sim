import { CITY_CELL_LABELS, type MapPosition } from '@/domain'
import type { CityMapHoverCardModel } from '../cityMap/CityMapHoverCard'
import { hintStyle } from './styles'

export function CityMapHint({
  prefersFinePointer,
  hintPosition,
  hoverCardModel,
}: {
  prefersFinePointer: boolean
  hintPosition: MapPosition | null
  hoverCardModel: CityMapHoverCardModel | null
}) {
  return (
    <div className="city-map-hint" style={hintStyle}>
      {prefersFinePointer ? (
        <span className="city-map-hint-muted">
          Слои: районы, спрос, конкуренция. На ПК подсказка следует за курсором. Клик по своей точке
          выбирает её для операций.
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
  )
}
