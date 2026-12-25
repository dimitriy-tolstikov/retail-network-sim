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
  'prod-milk': 40,
  'prod-bread': 55,
  'prod-eggs': 30,
  'prod-water': 50,
  'prod-cheese': 20,
  'prod-butter': 24,
  'prod-sausage': 20,
  'prod-juice': 34,
  'prod-yogurt': 30,
  'prod-cookies': 38,
  'prod-tea': 26,
  'prod-coffee': 20,
  'prod-sugar': 24,
  'prod-flour': 20,
  'prod-buckwheat': 24,
  'prod-rice': 24,
  'prod-pasta': 30,
  'prod-sour-cream': 24,
  'prod-cottage-cheese': 20,
  'prod-kefir': 30,
}

const MULTIPLIER_MIN = 0.5
const MULTIPLIER_MAX = 2.0
const ADAPTATION_NEW_WEIGHT = 0.3

/** How strongly daily demand reacts to our tag price vs market average. */
export const DEFAULT_PRICE_ELASTICITY = 1.0
const PRICE_FACTOR_MIN = 0.35
const PRICE_FACTOR_MAX = 1.8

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
  /**
   * Expected units for the day summed across stores, before the stock limit.
   * Optional: legacy callers that do not track stock fall back to the old
   * sold/baseline ratio.
   */
  demand?: number
  /** Units available at the start of the day summed across stores. */
  stock?: number
}

interface DailyProductSales {
  quantity: number
  demand?: number
  stock?: number
}

function aggregateDailySales(sales: ProductSales[]): Map<ProductId, DailyProductSales> {
  const daily = new Map<ProductId, DailyProductSales>()
  for (const sale of sales) {
    if (sale.quantity < 0) continue
    const entry = daily.get(sale.productId) ?? { quantity: 0 }
    entry.quantity += sale.quantity
    if (sale.demand !== undefined) entry.demand = (entry.demand ?? 0) + sale.demand
    if (sale.stock !== undefined) entry.stock = (entry.stock ?? 0) + sale.stock
    daily.set(sale.productId, entry)
  }
  return daily
}

/**
 * Adapts demand multipliers from the day's sell-through against available
 * stock instead of from raw sales volume. Affects only future demand; past
 * operations are never rewritten.
 *
 * Why not sales/baseline: sales are generated by
 * `baseline × multiplier × priceFactor`, so feeding them back gives
 * `m' = m × (0.7 + 0.3 × priceFactor)`. With a price below market
 * (priceFactor < 1) the multiplier collapses to 0.5, above market it grows to
 * 2.0. Stock does not depend on the multiplier, so it is a stable signal:
 *
 * - shortage (expected demand > stock at day start, with stock on hand):
 *   demand was not met → raise the multiplier by the unmet share;
 * - dead stock (nothing sold while stock was available): demand is lower than
 *   the model thinks → lower the multiplier;
 * - a fully served day, or a day without stock: no new information → keep the
 *   multiplier.
 *
 * One step per day, scaled by demandSensitivity, so a 1-day and a 30-day run
 * with the same daily inputs end at the same multiplier.
 *
 * Legacy entries without `demand`/`stock` keep the old
 * `0.7×old + 0.3×(sold / baseline)` update for backwards compatibility.
 */
export function updateAdaptationAfterSales(
  state: SimulationState,
  sales: ProductSales[],
): SimulationState {
  const daily = aggregateDailySales(sales)
  const demandMultipliers = { ...state.adaptation.demandMultipliers }
  const sensitivity = resolveAdaptationEconomy(state.adaptation).demandSensitivity
  const newWeight = clamp(ADAPTATION_NEW_WEIGHT * sensitivity, 0.05, 0.95)

  for (const [productId, entry] of daily) {
    const baseline = state.adaptation.baselineDemand[productId]
    if (baseline === undefined || baseline <= 0) continue

    const oldMultiplier = demandMultipliers[productId] ?? 1
    let next = oldMultiplier

    if (entry.demand !== undefined && entry.stock !== undefined) {
      if (entry.stock > 0 && entry.demand > entry.stock) {
        const unmetShare = (entry.demand - entry.stock) / Math.max(entry.demand, 1)
        next = oldMultiplier + newWeight * unmetShare
      } else if (entry.stock > 0 && entry.quantity === 0) {
        next = oldMultiplier - newWeight
      }
    } else {
      const ratio = entry.quantity / baseline
      next = (1 - newWeight) * oldMultiplier + newWeight * ratio
    }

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
