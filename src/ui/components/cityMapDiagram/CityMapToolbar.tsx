import { CityMapLayerToolbar } from '../cityMap/CityMapLayerToolbar'
import type { CityMapLayerMode } from '../cityMap/types'

export function CityMapToolbar({
  showLayerControls,
  layerMode,
  onLayerChange,
  layoutVariantLabel,
  onZoom,
  onResetView,
}: {
  showLayerControls: boolean
  layerMode: CityMapLayerMode
  onLayerChange: (layer: CityMapLayerMode) => void
  layoutVariantLabel?: string
  onZoom: (factor: number) => void
  onResetView: () => void
}) {
  return (
    <div className="city-map-iso-toolbar">
      {showLayerControls ? (
        <CityMapLayerToolbar
          layer={layerMode}
          onLayerChange={onLayerChange}
          layoutVariantLabel={layoutVariantLabel}
        />
      ) : null}
      <span className="city-map-iso-toolbar-hint">Перетащите · колёсико или щипок — зум</span>
      <button type="button" aria-label="Отдалить карту" onClick={() => onZoom(1.25)}>
        −
      </button>
      <button type="button" aria-label="Приблизить карту" onClick={() => onZoom(0.8)}>
        +
      </button>
      <button type="button" onClick={onResetView} onPointerDown={(e) => e.stopPropagation()}>
        Сбросить вид
      </button>
    </div>
  )
}
