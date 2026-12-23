import type { CityCellKind, CityDistrictZone, CityLayoutVariant } from '../types'

export const POPULATION_FACTOR: Record<CityCellKind, number> = {
  void: 0,
  street: 0.35,
  park: 0.25,
  residential_low: 0.72,
  residential_mid: 0.92,
  residential_high: 1.08,
  commercial: 1,
}

/** Human-readable district label for UI hints. */
export const CITY_CELL_LABELS: Record<CityCellKind, string> = {
  void: 'За городом',
  street: 'Улица',
  park: 'Парк',
  residential_low: 'Малоэтажный район',
  residential_mid: 'Спальный район',
  residential_high: 'Центр, плотная застройка',
  commercial: 'Торговое помещение в доме',
}

export const CITY_LAYOUT_VARIANTS: readonly CityLayoutVariant[] = [
  'classic',
  'harbor',
  'ring',
  'plateau',
]

export const VARIANT_LABELS: Record<CityLayoutVariant, string> = {
  classic: 'Классический остров',
  harbor: 'Портовый берег',
  ring: 'Кольцевой центр',
  plateau: 'Спальный плато',
}

export const DISTRICT_ZONE_LABELS: Record<CityDistrictZone, string> = {
  center: 'Центр',
  mid: 'Спальный пояс',
  outskirts: 'Окраины',
}

/** District patches per generated city (adaptive to the land area). */
export const MIN_DISTRICTS = 3
export const MAX_DISTRICTS = 6
export const LAND_CELLS_PER_DISTRICT = 40
/** Shop-space budget: enough rivals and free slots on every preset. */
export const MIN_COMMERCIAL = 8
export const MAX_COMMERCIAL = 14
export const LAND_CELLS_PER_COMMERCIAL = 12
/** Even lattice step of the road skeleton; keeps intersections from touching. */
export const STREET_STEP = 6
/** Residential clusters smaller than this get no map label. */
export const DISTRICT_LABEL_MIN_CELLS = 3
/** Minimum distance between district labels on the map. */
export const DISTRICT_LABEL_MIN_DISTANCE = 5
