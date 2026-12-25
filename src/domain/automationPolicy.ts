import { getDailyDemandForStore } from './demand'
import { getProductStockQuantity } from './inventory'
import { hasAutomationUnlock } from './automationUnlocks'
import { getAverageDailySales } from './automationSalesStats'
import type { AutomationRule, ProductId, SimulationState, StoreId, StoreState } from './types'

function storeStockQuantity(store: StoreState, productId: ProductId): number {
  return getProductStockQuantity(store, productId)
}

export function normalizeAutomationRule(rule: AutomationRule): AutomationRule {
  return {
    ...rule,
    scope: rule.scope ?? 'single',
    orderMode: rule.orderMode ?? 'fixed',
  }
}

function pendingQuantity(state: SimulationState, storeId: StoreId, productId: ProductId): number {
  return state.pendingOrders
    .filter((order) => order.storeId === storeId && order.productId === productId)
    .reduce((sum, order) => sum + order.quantity, 0)
}

function effectiveStock(
  state: SimulationState,
  storeId: StoreId,
  productId: ProductId,
  rule: AutomationRule,
): number {
  const store = state.stores.find((item) => item.id === storeId)
  if (!store) return 0
  const stock = storeStockQuantity(store, productId)
  // Pending orders are counted by default to prevent double-ordering.
  // Set considerPending=false to opt out (advanced/manual control).
  const includePending = rule.considerPending !== false
  return includePending ? stock + pendingQuantity(state, storeId, productId) : stock
}

function applyExclude(productIds: ProductId[], rule: AutomationRule) {
  if (!rule.excludeProductIds?.length) {
    return productIds
  }
  const excluded = new Set(rule.excludeProductIds)
  return productIds.filter((id) => !excluded.has(id))
}

function catalogProductIds(state: SimulationState): ProductId[] {
  return state.catalog.map((product) => product.id)
}

/** Catalog products sorted by revenue over the rolling sales history (best first). */
function rankedProductIds(state: SimulationState): ProductId[] {
  const scored = state.catalog.map((product) => {
    const sold = (state.salesRolling[product.id] ?? []).reduce((a, b) => a + b, 0)
    return { id: product.id, revenue: sold * product.priceCents }
  })
  scored.sort((a, b) => b.revenue - a.revenue)
  return scored.map((item) => item.id)
}

function abcTopA(rule: AutomationRule): number {
  return rule.abc ? Math.max(0, Math.floor(rule.abc.topA)) : 0
}

/**
 * ABC split by revenue: A = top `topA` SKUs, B = the next `topA` SKUs,
 * C = everything else. The rule targets A and B; C products are still ranked
 * (with cCoverDays) when a rule evaluates them directly.
 */
function abcTargets(state: SimulationState, rule: AutomationRule): ProductId[] {
  if (!hasAutomationUnlock(state, 'tier-abc') || !rule.abc) {
    return rule.productId ? [rule.productId] : []
  }

  return rankedProductIds(state).slice(0, abcTopA(rule) * 2)
}

export function expandRuleTargets(
  state: SimulationState,
  ruleInput: AutomationRule,
  _storeId: StoreId,
): ProductId[] {
  const rule = normalizeAutomationRule(ruleInput)
  const scope = rule.scope ?? 'single'

  let targets: ProductId[]

  switch (scope) {
    case 'stallCatalog':
      if (!hasAutomationUnlock(state, 'scope-stall-five')) {
        targets = [rule.productId]
      } else {
        targets = catalogProductIds(state).slice(0, 5)
      }
      break
    case 'fullCatalog':
      if (!hasAutomationUnlock(state, 'scope-full-catalog')) {
        targets = [rule.productId]
      } else {
        targets = catalogProductIds(state)
      }
      break
    case 'abc':
      targets = abcTargets(state, rule)
      break
    case 'single':
    default:
      targets = [rule.productId]
      break
  }

  return applyExclude(targets, rule)
}

export interface ReplenishmentResult {
  shouldOrder: boolean
  quantity: number
  targetStock?: number
}

function coverDaysForProduct(
  state: SimulationState,
  productId: ProductId,
  rule: AutomationRule,
  abcRank: 'A' | 'B' | 'C' | null,
): number {
  let days = rule.coverDays ?? 0
  if (abcRank === 'A' && rule.abc) days = rule.abc.aCoverDays
  if (abcRank === 'B' && rule.abc) days = rule.abc.bCoverDays
  if (abcRank === 'C' && rule.abc) days = rule.abc.cCoverDays

  if (hasAutomationUnlock(state, 'adapt-boost')) {
    const multiplier = state.adaptation.demandMultipliers[productId] ?? 1
    if (multiplier > 1.1 && rule.adaptBoostExtraDays) {
      days += rule.adaptBoostExtraDays
    }
  }

  return days
}

function abcRankForProduct(
  state: SimulationState,
  rule: AutomationRule,
  productId: ProductId,
): 'A' | 'B' | 'C' | null {
  if (!rule.abc || rule.scope !== 'abc' || !hasAutomationUnlock(state, 'tier-abc')) return null
  const topA = abcTopA(rule)
  const index = rankedProductIds(state).indexOf(productId)
  if (index < 0) return 'C'
  if (index < topA) return 'A'
  if (index < topA * 2) return 'B'
  return 'C'
}

function statsWindowDays(state: SimulationState): number {
  if (hasAutomationUnlock(state, 'demand-analytics')) return 14
  return 0
}

/** Recorded sales days needed before the rolling average is trusted over modeled demand. */
const MIN_STATS_HISTORY_DAYS = 3

function statsAverageDailySales(
  state: SimulationState,
  productId: ProductId,
  windowDays: number,
): number {
  const history = state.salesRolling[productId] ?? []
  if (history.length < MIN_STATS_HISTORY_DAYS) return 0
  return getAverageDailySales(state, productId, windowDays)
}

export function computeReplenishment(
  state: SimulationState,
  storeId: StoreId,
  productId: ProductId,
  ruleInput: AutomationRule,
): ReplenishmentResult {
  const rule = normalizeAutomationRule(ruleInput)
  const stock = effectiveStock(state, storeId, productId, rule)
  const orderMode = rule.orderMode ?? 'fixed'

  if (orderMode === 'fixed') {
    if (stock < rule.minStock) {
      return { shouldOrder: true, quantity: rule.orderQty, targetStock: rule.minStock }
    }
    return { shouldOrder: false, quantity: 0 }
  }

  if (orderMode === 'fillTo') {
    if (!hasAutomationUnlock(state, 'act-fill-to')) {
      return computeReplenishment(state, storeId, productId, {
        ...rule,
        orderMode: 'fixed',
      })
    }
    const target = rule.targetStock ?? rule.minStock
    if (stock < target) {
      return { shouldOrder: true, quantity: target - stock, targetStock: target }
    }
    return { shouldOrder: false, quantity: 0 }
  }

  if (orderMode === 'demandFactor') {
    if (!hasAutomationUnlock(state, 'demand-analytics')) {
      return computeReplenishment(state, storeId, productId, {
        ...rule,
        orderMode: 'fixed',
      })
    }
    const demand = getDailyDemandForStore(state, storeId, productId)
    const threshold = (rule.demandFactor ?? 1) * demand
    if (stock < threshold) {
      const qty = Math.max(0, Math.ceil(threshold - stock))
      return { shouldOrder: qty > 0, quantity: qty, targetStock: threshold }
    }
    return { shouldOrder: false, quantity: 0 }
  }

  if (orderMode === 'daysCover' || orderMode === 'statsAvg') {
    if (!hasAutomationUnlock(state, 'cond-days-cover')) {
      return computeReplenishment(state, storeId, productId, {
        ...rule,
        orderMode: 'fixed',
      })
    }

    const rank = abcRankForProduct(state, rule, productId)
    const coverDays = coverDaysForProduct(state, productId, rule, rank)

    const windowDays = statsWindowDays(state)
    const average =
      orderMode === 'statsAvg' && windowDays > 0
        ? statsAverageDailySales(state, productId, windowDays)
        : 0
    // Empty, too-short or all-zero history gives no signal: use modeled demand.
    const daily = average > 0 ? average : getDailyDemandForStore(state, storeId, productId)

    const target = Math.ceil(coverDays * daily)
    if (target > 0 && stock < target) {
      return { shouldOrder: true, quantity: target - stock, targetStock: target }
    }
    return { shouldOrder: false, quantity: 0 }
  }

  return { shouldOrder: false, quantity: 0 }
}
