import { resolveAdaptationEconomy } from './adaptationConfig'
import { REGISTER_DEMAND_BONUS } from './economy'
import type { ProductId, SimulationState } from './types'

/**
 * Default baseline daily demand (units/day) for all stage catalogs.
 * Stall uses the first 5; shop/network append more SKUs with the same defaults.
 */
export const DEFAULT_BASELINE_DEMAND: Record<string, number> = {
  'prod-milk': 20,
  'prod-bread': 30,
  'prod-eggs': 15,
  'prod-water': 25,
  'prod-cheese': 10,
  'prod-butter': 12,
  'prod-sausage': 10,
  'prod-juice': 18,
  'prod-yogurt': 15,
  'prod-cookies': 20,
  'prod-tea': 14,
  'prod-coffee': 10,
  'prod-sugar': 12,
  'prod-flour': 10,
  'prod-buckwheat': 12,
  'prod-rice': 12,
  'prod-pasta': 15,
  'prod-sour-cream': 12,
  'prod-cottage-cheese': 10,
  'prod-kefir': 16,
}

const MULTIPLIER_MIN = 0.5
const MULTIPLIER_MAX = 2.0
const ADAPTATION_NEW_WEIGHT = 0.3

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * Daily demand units for a product:
 * round(baseline × multiplier × registerFactor), floored at 0.
 * Extra cash registers increase throughput (+25% each beyond the first).
 */
export function getDailyDemand(state: SimulationState, productId: ProductId): number {
  const baseline = state.adaptation.baselineDemand[productId] ?? 0
  const multiplier = state.adaptation.demandMultipliers[productId] ?? 1
  const registers = Math.max(1, state.cashRegisters)
  const registerFactor = 1 + REGISTER_DEMAND_BONUS * (registers - 1)
  return Math.max(0, Math.round(baseline * multiplier * registerFactor))
}

export interface ProductSales {
  productId: ProductId
  quantity: number
}

/**
 * Nudges demand multipliers from recent sales volume vs baseline.
 * Affects only future demand; does not rewrite past operations.
 *
 * multiplier = clamp(0.5..2.0, 0.7×old + 0.3×(sold/baseline))
 */
export function updateAdaptationAfterSales(
  state: SimulationState,
  sales: ProductSales[],
): SimulationState {
  const soldByProduct: Record<string, number> = {}
  for (const sale of sales) {
    if (sale.quantity <= 0) continue
    soldByProduct[sale.productId] = (soldByProduct[sale.productId] ?? 0) + sale.quantity
  }

  const demandMultipliers = { ...state.adaptation.demandMultipliers }

  for (const [productId, sold] of Object.entries(soldByProduct)) {
    const baseline = state.adaptation.baselineDemand[productId]
    if (baseline === undefined || baseline <= 0) continue

    const sensitivity = resolveAdaptationEconomy(state.adaptation).demandSensitivity
    const newWeight = clamp(ADAPTATION_NEW_WEIGHT * sensitivity, 0.05, 0.95)
    const oldWeight = 1 - newWeight

    const oldMultiplier = demandMultipliers[productId] ?? 1
    const ratio = sold / baseline
    const next = oldWeight * oldMultiplier + newWeight * ratio
    demandMultipliers[productId] = clamp(next, MULTIPLIER_MIN, MULTIPLIER_MAX)
  }

  return {
    ...state,
    adaptation: {
      ...state.adaptation,
      demandMultipliers,
    },
  }
}

/** Restores multipliers to 1 and baselines to DEFAULT_BASELINE_DEMAND for catalog SKUs. */
export function resetAdaptation(state: SimulationState): SimulationState {
  const demandMultipliers: Record<string, number> = {}
  const baselineDemand: Record<string, number> = {}

  for (const product of state.catalog) {
    demandMultipliers[product.id] = 1
    baselineDemand[product.id] =
      DEFAULT_BASELINE_DEMAND[product.id] ?? state.adaptation.baselineDemand[product.id] ?? 3
  }

  return {
    ...state,
    adaptation: {
      ...state.adaptation,
      demandMultipliers,
      baselineDemand,
    },
  }
}
