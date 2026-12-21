export type CityMapLayerMode = 'districts' | 'demand' | 'competition'

export const CITY_MAP_LAYER_OPTIONS: ReadonlyArray<{
  id: CityMapLayerMode
  label: string
}> = [
  { id: 'districts', label: 'Районы' },
  { id: 'demand', label: 'Спрос' },
  { id: 'competition', label: 'Конкуренция' },
]
