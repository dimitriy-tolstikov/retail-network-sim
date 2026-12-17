import { getDailyDemand } from './demand'
import { hasAutomationUnlock } from './automationUnlocks'
import { getAverageDailySales } from './automationSalesStats'
import type { AutomationRule, ProductId, SimulationState, StoreId, StoreState } from './types'

function storeStockQuantity(store: StoreState, productId: ProductId): number {
  return store.stock.find((item) => item.productId === productId)?.quantity ?? 0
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
  const includePending = rule.considerPending === true && hasAutomationUnlock(state, 'cond-pending')
  return includePending ? stock + pendingQuantity(state, storeId, productId) : stock
}

function applyExclude(state: SimulationState, productIds: ProductId[], rule: AutomationRule) {
  if (!hasAutomationUnlock(state, 'exclude-list') || !rule.excludeProductIds?.length) {
    return productIds
  }
  const excluded = new Set(rule.excludeProductIds)
  return productIds.filter((id) => !excluded.has(id))
}

function catalogProductIds(state: SimulationState): ProductId[] {
  return state.catalog.map((product) => product.id)
}

function abcTargets(state: SimulationState, rule: AutomationRule): ProductId[] {
  if (!hasAutomationUnlock(state, 'tier-abc') || !rule.abc) {
    return rule.productId ? [rule.productId] : []
  }

  const scored = state.catalog.map((product) => {
    const sold = (state.salesRolling[product.id] ?? []).reduce((a, b) => a + b, 0)
    const revenue = sold * product.priceCents
    return { id: product.id, revenue }
  })
  scored.sort((a, b) => b.revenue - a.revenue)
  const top = scored.slice(0, rule.abc.topA).map((item) => item.id)
  return top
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

  return applyExclude(state, targets, rule)
}

export interface ReplenishmentResult {
  shouldOrder: boolean
  quantity: number
  targetStock?: number
}

function coverDaysForProduct(
  state: SimulationState,
  storeId: StoreId,
  productId: ProductId,
  rule: AutomationRule,
  abcRank: 'A' | 'B' | 'C' | null,
): number {
  let days = rule.coverDays ?? 0
  if (abcRank === 'A' && rule.abc) days = rule.abc.aCoverDays
  if (abcRank === 'B' && rule.abc) days = rule.abc.bCoverDays
  if (abcRank === 'C' && rule.abc) days = rule.abc.cCoverDays

  if (hasAutomationUnlock(state, 'scope-store-override') && rule.storeCoverDayBonus?.[storeId]) {
    days += rule.storeCoverDayBonus[storeId]!
  }

  if (hasAutomationUnlock(state, 'adapt-boost')) {
    const multiplier = state.adaptation.demandMultipliers[productId] ?? 1
    if (multiplier > 1.1 && rule.adaptBoostExtraDays) {
      days += rule.adaptBoostExtraDays
    }
  }

  return days
}

function abcRankForProduct(state: SimulationState, rule: AutomationRule, productId: ProductId) {
  if (!rule.abc || rule.scope !== 'abc') return null
  const targets = abcTargets(state, rule)
  if (targets.includes(productId)) return 'A' as const
  return 'C' as const
}

function statsWindowDays(state: SimulationState): number {
  if (hasAutomationUnlock(state, 'stats-window-30')) return 30
  if (hasAutomationUnlock(state, 'stats-window-7')) return 7
  return 0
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
    if (!hasAutomationUnlock(state, 'param-from-demand')) {
      return computeReplenishment(state, storeId, productId, {
        ...rule,
        orderMode: 'fixed',
      })
    }
    const demand = getDailyDemand(state, productId)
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
    const coverDays = coverDaysForProduct(state, storeId, productId, rule, rank)

    let daily =
      orderMode === 'statsAvg' && statsWindowDays(state) > 0
        ? getAverageDailySales(state, productId, statsWindowDays(state))
        : getDailyDemand(state, productId)

    if (orderMode === 'statsAvg' && statsWindowDays(state) === 0) {
      daily = getDailyDemand(state, productId)
    }

    const target = Math.ceil(coverDays * daily)
    if (target > 0 && stock < target) {
      return { shouldOrder: true, quantity: target - stock, targetStock: target }
    }
    return { shouldOrder: false, quantity: 0 }
  }

  return { shouldOrder: false, quantity: 0 }
}
