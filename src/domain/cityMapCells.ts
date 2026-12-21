import { getPopulationDemandFactor } from './cityLayout'
import { averagePriceSimilarityForStore, getCityMap, mapDistance } from './cityMap'
import { COMPETITOR_INFLUENCE_RADIUS } from './economy'
import type { MapPosition, SimulationState, StoreState } from './types'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function catalogPriceSimilarityToRival(
  state: SimulationState,
  rival: { priceCents: Record<string, number> },
): number {
  const probe: StoreState = {
    id: '__probe__',
    name: 'probe',
    stockLots: [],
    position: { x: 0, y: 0 },
  }
  return averagePriceSimilarityForStore(state, probe, rival as never)
}

/** Competition-only multiplier 0.2..1 (lower = busier rivals nearby). */
export function getCellCompetitionFactor(state: SimulationState, position: MapPosition): number {
  const cityMap = getCityMap(state)
  let penalty = 0

  for (const rival of cityMap.competitors) {
    const d = mapDistance(position, rival.position)
    if (d > COMPETITOR_INFLUENCE_RADIUS) continue
    const proximity = Math.exp(-d / 1.75)
    const priceSim = catalogPriceSimilarityToRival(state, rival)
    penalty += proximity * priceSim * 0.38
  }

  for (const store of state.stores) {
    if (!store.position) continue
    const d = mapDistance(position, store.position)
    if (d <= 0.01) continue
    if (d < 2.5) {
      penalty += 0.12 * Math.exp(-d)
    }
  }

  return clamp(1 - penalty, 0.2, 1)
}

/** Combined population × competition for map overlays and hover cards. */
export function getCellDemandFactor(state: SimulationState, position: MapPosition): number {
  const cityMap = getCityMap(state)
  const population = getPopulationDemandFactor(cityMap, position)
  const competition = getCellCompetitionFactor(state, position)
  return clamp(competition * population, 0.15, 1.35)
}
