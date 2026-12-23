import { getPopulationDemandFactor } from './cityLayout'
import { competitionPenaltyAt, getCityMap } from './cityMap'
import type { MapPosition, SimulationState } from './types'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Competition-only multiplier 0.2..1 (lower = busier rivals nearby). */
export function getCellCompetitionFactor(state: SimulationState, position: MapPosition): number {
  return clamp(1 - competitionPenaltyAt(state, position), 0.2, 1)
}

/** Combined population × competition for map overlays and hover cards. */
export function getCellDemandFactor(state: SimulationState, position: MapPosition): number {
  const cityMap = getCityMap(state)
  const population = getPopulationDemandFactor(cityMap, position)
  const competition = getCellCompetitionFactor(state, position)
  return clamp(competition * population, 0.15, 1.35)
}
