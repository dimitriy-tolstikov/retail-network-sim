/**
 * City map generation and queries.
 * Implementation is split by responsibility in `./cityLayout/`.
 */

export type { CityCellKind } from './types'

// Constants and labels
export { CITY_CELL_LABELS, CITY_LAYOUT_VARIANTS } from './cityLayout/constants'
export { cityLayoutVariantLabel, pickCityLayoutVariantFromSeed } from './cityLayout/variant'

// Generation
export { pickMaximinPositions } from './cityLayout/positions'
export type { CityLayout } from './cityLayout/generate'
export { buildCityLayout, buildDefaultCityCells } from './cityLayout/generate'

// Queries and placement
export {
  getCityCellKind,
  getPopulationDemandFactor,
  isRetailPlacementCell,
  listCellsOfKind,
  pickDefaultCompetitorPositions,
} from './cityLayout/queries'
export { pickDefaultStallPosition } from './cityLayout/stall'

// Labels
export type { CityDistrictLabel } from './cityLayout/labels'
export { listCityDistrictLabels } from './cityLayout/labels'

// Map maintenance
export { ensureCityLayout, farthestCommercialFrom } from './cityLayout/ensure'
