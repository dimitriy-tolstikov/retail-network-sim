import { getLocalizedMarketPriceCents, getProximityDemandFactor } from './cityMap'
import { resolveAdaptationEconomy } from './adaptationConfig'
import { REGISTER_DEMAND_BONUS } from './economy'
import { marketPriceCentsFromCost, priceCentsForTargetMargin } from './pricing'
import type { MoneyCents, ProductId, SimulationState, StoreId } from './types'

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

/** How strongly daily demand reacts to our tag price vs market average. */
export const DEFAULT_PRICE_ELASTICITY = 1.25
const PRICE_FACTOR_MIN = 0.2
const PRICE_FACTOR_MAX = 2.5

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function getProductMarketPriceCents(
  state: SimulationState,
  productId: ProductId,
): MoneyCents {
  const stored = state.adaptation.marketPriceCents?.[productId]
  if (stored !== undefined && stored > 0) {
    return stored
  }
  const product = state.catalog.find((item) => item.id === productId)
  if (!product) {
    return 1
  }
  const economy = resolveAdaptationEconomy(state.adaptation)
  return Math.max(
    product.costCents,
    priceCentsForTargetMargin(product.costCents, economy.targetMarginRate),
  )
}

/**
 * Demand multiplier from our shelf tag vs average market price.
 * Below market → above 1; above market → below 1; equal → 1.
 */
export function getPriceDemandFactor(
  marketPriceCents: number,
  ourPriceCents: number,
  elasticity = DEFAULT_PRICE_ELASTICITY,
): number {
  if (marketPriceCents <= 0 || ourPriceCents <= 0) {
    return 1
  }
  const ratio = marketPriceCents / ourPriceCents
  const factor = ratio ** elasticity
  return clamp(factor, PRICE_FACTOR_MIN, PRICE_FACTOR_MAX)
}

/**
 * Daily demand units for a product:
 * round(baseline × multiplier × registerFactor × priceFactor), floored at 0.
 * Extra cash registers increase throughput (+25% each beyond the first).
 */
function coreDailyDemandUnits(
  state: SimulationState,
  productId: ProductId,
  priceFactor: number,
  locationFactor = 1,
): number {
  const baseline = state.adaptation.baselineDemand[productId] ?? 0
  const multiplier = state.adaptation.demandMultipliers[productId] ?? 1
  const registers = Math.max(1, state.cashRegisters)
  const registerFactor = 1 + REGISTER_DEMAND_BONUS * (registers - 1)
  return Math.max(
    0,
    Math.round(baseline * multiplier * registerFactor * priceFactor * locationFactor),
  )
}

export function getDailyDemand(state: SimulationState, productId: ProductId): number {
  const marketPriceCents = getProductMarketPriceCents(state, productId)
  const product = state.catalog.find((item) => item.id === productId)
  const ourPriceCents = product?.priceCents ?? marketPriceCents
  const priceFactor = getPriceDemandFactor(marketPriceCents, ourPriceCents)
  return coreDailyDemandUnits(state, productId, priceFactor)
}

export function priceDemandFactorForStore(
  state: SimulationState,
  storeId: StoreId,
  productId: ProductId,
): number {
  const product = state.catalog.find((p) => p.id === productId)
  const market = getLocalizedMarketPriceCents(state, storeId, productId)
  const our = product?.priceCents ?? market
  return getPriceDemandFactor(market, our)
}

/** Location-aware demand for a single store (map competition + local market price). */
export function getDailyDemandForStore(
  state: SimulationState,
  storeId: StoreId,
  productId: ProductId,
): number {
  const store = state.stores.find((item) => item.id === storeId)
  if (!store) {
    return 0
  }
  const priceFactor = priceDemandFactorForStore(state, storeId, productId)
  const locationFactor = getProximityDemandFactor(state, store)
  return coreDailyDemandUnits(state, productId, priceFactor, locationFactor)
}

export function getDailyDemandAtStore(
  state: SimulationState,
  storeId: StoreId,
  productId: ProductId,
): number {
  return getDailyDemandForStore(state, storeId, productId)
}

export interface ProductSales {
  productId: ProductId
  quantity: number
}

export interface AdaptAfterSalesOptions {
  /**
   * Number of stores the sales were aggregated from. Baseline demand is per
   * store, so sold units are averaged across stores before comparing.
   * Defaults to 1.
   */
  storeCount?: number
}

/**
 * Nudges demand multipliers from recent sales volume vs baseline.
 * Affects only future demand; does not rewrite past operations.
 *
 * Call it once per simulated day with that day's sales (not once per batch),
 * otherwise the ratio grows with the run length and multipliers hit the cap.
 *
 * multiplier = clamp(0.5..2.0, 0.7×old + 0.3×(sold / (baseline × stores)))
 */
export function updateAdaptationAfterSales(
  state: SimulationState,
  sales: ProductSales[],
  options: AdaptAfterSalesOptions = {},
): SimulationState {
  const storeCount = Math.max(1, options.storeCount ?? 1)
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
    const ratio = sold / (baseline * storeCount)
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
  const economy = resolveAdaptationEconomy(state.adaptation)
  const marketPriceCents: Record<string, number> = {}

  for (const product of state.catalog) {
    demandMultipliers[product.id] = 1
    baselineDemand[product.id] =
      DEFAULT_BASELINE_DEMAND[product.id] ?? state.adaptation.baselineDemand[product.id] ?? 3
    marketPriceCents[product.id] = Math.max(
      product.costCents,
      priceCentsForTargetMargin(product.costCents, economy.targetMarginRate),
    )
  }

  return {
    ...state,
    adaptation: {
      ...state.adaptation,
      demandMultipliers,
      baselineDemand,
      marketPriceCents,
    },
  }
}

/** Fills missing market prices from catalog costs and economy margin reference. */
export function ensureAdaptationMarketPrices(state: SimulationState): SimulationState {
  const economy = resolveAdaptationEconomy(state.adaptation)
  const marketPriceCents = { ...(state.adaptation.marketPriceCents ?? {}) }
  let changed = state.adaptation.marketPriceCents === undefined

  for (const product of state.catalog) {
    if (marketPriceCents[product.id] === undefined || marketPriceCents[product.id]! <= 0) {
      marketPriceCents[product.id] = marketPriceCentsFromCost(
        product.costCents,
        economy.targetMarginRate,
      )
      changed = true
    }
  }

  if (!changed) {
    return state
  }

  return {
    ...state,
    adaptation: {
      ...state.adaptation,
      marketPriceCents,
    },
  }
}
