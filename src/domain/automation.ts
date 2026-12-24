import { getProductUnitOrderCostCents } from './adaptationConfig'
import { formatInteger } from './formatInteger'
import { placeOrder } from './orders'
import {
  computeReplenishment,
  expandRuleTargets,
  normalizeAutomationRule,
} from './automationPolicy'
import { getProductStockQuantity } from './inventory'
import { getMaxAutomationRuleSlots, hasAutomationUnlock } from './automationUnlocks'
import {
  DomainError,
  type AutomationBudget,
  type AutomationOperation,
  type AutomationRule,
  type ProductId,
  type SimulationState,
  type StoreState,
} from './types'

export interface RunAutomationOptions {
  at: string
  idFactory: () => string
  /** If set, only these rules are evaluated (manual test of one rule). */
  onlyRuleIds?: string[]
}

export interface AutomationPreviewLine {
  storeId: string
  productId: ProductId
  ruleId: string
  quantity: number
  description: string
}

export interface PreviewAutomationOptions {
  onlyRuleIds?: string[]
}

export function getStoreStockQuantity(store: StoreState, productId: ProductId): number {
  return getProductStockQuantity(store, productId)
}

function storesForAutomation(state: SimulationState): StoreState[] {
  if (hasAutomationUnlock(state, 'scope-per-store')) {
    return state.stores
  }
  const first = state.stores[0]
  return first ? [first] : []
}

function buildAutomationDescription(
  state: SimulationState,
  rule: AutomationRule,
  productName: string,
  quantity: number,
  stock: number,
  target?: number,
): string {
  if (hasAutomationUnlock(state, 'onec-core')) {
    const targetPart =
      target !== undefined
        ? `, цель ${formatInteger(target)}`
        : `, порог ${formatInteger(rule.minStock)}`
    return `Автозаказ: ${productName} — было ${formatInteger(stock)}${targetPart}, заказано ${formatInteger(quantity)} шт. (прибудет завтра)`
  }
  return `Автозаказ: остаток ${productName} < ${formatInteger(rule.minStock)}, заказ ${formatInteger(quantity)} шт. (прибудет завтра)`
}

interface PlannedOrder {
  storeId: string
  productId: ProductId
  ruleId: string
  quantity: number
  unitCostCents: number
  description: string
}

/**
 * Daily automation budget.
 *
 * `AutomationRule.dailyBudgetCents` caps automation spending per store per
 * simulation day. When several enabled rules declare it, the effective cap is
 * the minimum across them: a rule evaluated later cannot raise the limit, and
 * the result does not depend on rule order. Disabled rules do not contribute,
 * and testing one rule with `onlyRuleIds` does not lift the shared cap.
 *
 * Spend accumulates in `state.automationBudget` and resets when `state.day`
 * changes, so repeated runs on one day (including the manual "Проверить
 * сейчас" button) share the same budget. Only successfully placed orders
 * consume it.
 */
function budgetAccountForDay(state: SimulationState): AutomationBudget {
  const existing = state.automationBudget
  if (existing && existing.day === state.day) {
    return { day: existing.day, spentByStoreCents: { ...existing.spentByStoreCents } }
  }
  return { day: state.day, spentByStoreCents: {} }
}

function dailyBudgetLimitCents(state: SimulationState): number | undefined {
  if (!hasAutomationUnlock(state, 'budget-daily')) return undefined
  let limit: number | undefined
  for (const rule of state.automationRules) {
    if (!rule.enabled || rule.dailyBudgetCents === undefined) continue
    limit = limit === undefined ? rule.dailyBudgetCents : Math.min(limit, rule.dailyBudgetCents)
  }
  return limit
}

function planAutomationOrders(
  state: SimulationState,
  options: PreviewAutomationOptions,
): PlannedOrder[] {
  if (!hasAutomationUnlock(state, 'onec-core')) {
    return []
  }

  const seen = new Set<string>()
  const planned: PlannedOrder[] = []
  const budgetByStore = new Map<string, number>()

  const budgetLimit = dailyBudgetLimitCents(state)
  if (budgetLimit !== undefined) {
    const spentByStore = budgetAccountForDay(state).spentByStoreCents
    for (const store of storesForAutomation(state)) {
      const spent = spentByStore[store.id] ?? 0
      budgetByStore.set(store.id, Math.max(0, budgetLimit - spent))
    }
  }

  for (const rawRule of state.automationRules) {
    const rule = normalizeAutomationRule(rawRule)
    if (!rule.enabled) continue
    if (options.onlyRuleIds && !options.onlyRuleIds.includes(rule.id)) continue

    for (const store of storesForAutomation(state)) {
      const productIds = expandRuleTargets(state, rule, store.id)
      let remainingBudget = budgetByStore.get(store.id)

      for (const productId of productIds) {
        const dedupeKey = `${store.id}:${productId}`
        if (seen.has(dedupeKey)) continue

        const replenishment = computeReplenishment(state, store.id, productId, rule)
        if (!replenishment.shouldOrder || replenishment.quantity <= 0) continue

        const product = state.catalog.find((item) => item.id === productId)
        if (!product) continue

        let quantity = replenishment.quantity
        const unitCost = getProductUnitOrderCostCents(state, product)
        let totalCost = quantity * unitCost

        if (remainingBudget !== undefined) {
          if (remainingBudget <= 0) continue
          if (totalCost > remainingBudget) {
            quantity = Math.floor(remainingBudget / unitCost)
            if (quantity <= 0) continue
            totalCost = quantity * unitCost
          }
          remainingBudget -= totalCost
          budgetByStore.set(store.id, remainingBudget)
        }

        const currentStore = state.stores.find((item) => item.id === store.id)!
        const stock = getStoreStockQuantity(currentStore, productId)
        const description = buildAutomationDescription(
          state,
          rule,
          product.name,
          quantity,
          stock,
          replenishment.targetStock,
        )

        planned.push({
          storeId: store.id,
          productId,
          ruleId: rule.id,
          quantity,
          unitCostCents: unitCost,
          description,
        })

        seen.add(dedupeKey)
      }
    }
  }

  return planned
}

/** Upsert an automation rule by id. */
export function setAutomationRule(state: SimulationState, rule: AutomationRule): SimulationState {
  const normalized = normalizeAutomationRule(rule)
  const index = state.automationRules.findIndex((item) => item.id === normalized.id)
  const isNew = index === -1

  if (isNew) {
    const max = getMaxAutomationRuleSlots(state)
    if (state.automationRules.length >= max) {
      throw new DomainError(
        'AUTOMATION_RULE_SLOT_LIMIT',
        `Достигнут лимит политик автозаказа (${max})`,
      )
    }
  }

  const automationRules =
    index === -1
      ? [...state.automationRules, normalized]
      : state.automationRules.map((item, i) => (i === index ? normalized : item))

  return { ...state, automationRules }
}

/** Remove an automation rule by id (no-op if missing). */
export function removeAutomationRule(state: SimulationState, ruleId: string): SimulationState {
  return {
    ...state,
    automationRules: state.automationRules.filter((item) => item.id !== ruleId),
  }
}

export function previewAutomation(
  state: SimulationState,
  options: PreviewAutomationOptions = {},
): AutomationPreviewLine[] {
  return planAutomationOrders(state, options).map((item) => ({
    storeId: item.storeId,
    productId: item.productId,
    ruleId: item.ruleId,
    quantity: item.quantity,
    description: item.description,
  }))
}

/**
 * For each enabled rule × store: if stock(product) < minStock, place a delayed order.
 * On success, append an automation operation linked to the order.
 * On insufficient cash, skip the order but append an automation operation that
 * explains why, so the failure stays visible in the history.
 */
export function runAutomation(
  state: SimulationState,
  options: RunAutomationOptions,
): SimulationState {
  if (!hasAutomationUnlock(state, 'onec-core')) {
    return state
  }

  let next = state
  const planned = planAutomationOrders(next, { onlyRuleIds: options.onlyRuleIds })
  let budget = hasAutomationUnlock(state, 'budget-daily') ? budgetAccountForDay(state) : undefined

  for (const item of planned) {
    const orderId = options.idFactory()
    const orderOpId = options.idFactory()
    try {
      next = placeOrder(next, {
        storeId: item.storeId,
        productId: item.productId,
        quantity: item.quantity,
        at: options.at,
        operationId: orderOpId,
        orderId,
      })
    } catch (error) {
      if (error instanceof DomainError && error.code === 'INSUFFICIENT_CASH') {
        const productName =
          next.catalog.find((product) => product.id === item.productId)?.name ?? item.productId
        const failedOp: AutomationOperation = {
          id: options.idFactory(),
          type: 'automation',
          storeId: item.storeId,
          createdAt: options.at,
          ruleId: item.ruleId,
          description: `Автозаказ не выполнен: недостаточно средств для заказа ${formatInteger(item.quantity)} шт. «${productName}»`,
        }
        next = {
          ...next,
          operations: [...next.operations, failedOp],
        }
        continue
      }
      throw error
    }

    if (budget) {
      budget = {
        ...budget,
        spentByStoreCents: {
          ...budget.spentByStoreCents,
          [item.storeId]:
            (budget.spentByStoreCents[item.storeId] ?? 0) + item.quantity * item.unitCostCents,
        },
      }
    }

    const automationOp: AutomationOperation = {
      id: options.idFactory(),
      type: 'automation',
      storeId: item.storeId,
      createdAt: options.at,
      ruleId: item.ruleId,
      description: item.description,
      relatedOperationId: orderOpId,
    }

    next = {
      ...next,
      operations: [...next.operations, automationOp],
    }
  }

  if (budget) {
    next = { ...next, automationBudget: budget }
  }

  return next
}
