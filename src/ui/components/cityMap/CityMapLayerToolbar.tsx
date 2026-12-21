import type { CityMapLayerMode } from './types'
import { CITY_MAP_LAYER_OPTIONS } from './types'

export function CityMapLayerToolbar({
  layer,
  onLayerChange,
  layoutVariantLabel,
}: {
  layer: CityMapLayerMode
  onLayerChange: (mode: CityMapLayerMode) => void
  layoutVariantLabel?: string
}) {
  return (
    <div className="city-map-iso-toolbar--layers">
      <div className="city-map-layer-tabs" role="tablist" aria-label="Слой карты">
        {CITY_MAP_LAYER_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={layer === opt.id}
            className={
              layer === opt.id
                ? 'city-map-layer-tab city-map-layer-tab--active'
                : 'city-map-layer-tab'
            }
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onLayerChange(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {layoutVariantLabel ? (
        <span className="city-map-iso-toolbar-variant">{layoutVariantLabel}</span>
      ) : null}
    </div>
  )
}
