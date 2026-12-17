import { placeOrder } from './orders'
import {
  DomainError,
  type AutomationOperation,
  type AutomationRule,
  type ProductId,
  type SimulationState,
  type StoreState,
} from './types'

export interface RunAutomationOptions {
  at: string
  idFactory: () => string
}

export function getStoreStockQuantity(store: StoreState, productId: ProductId): number {
  return store.stock.find((item) => item.productId === productId)?.quantity ?? 0
}

/** Upsert an automation rule by id. */
export function setAutomationRule(state: SimulationState, rule: AutomationRule): SimulationState {
  const index = state.automationRules.findIndex((item) => item.id === rule.id)
  const automationRules =
    index === -1
      ? [...state.automationRules, rule]
      : state.automationRules.map((item, i) => (i === index ? rule : item))

  return { ...state, automationRules }
}

/**
 * For each enabled rule × store: if stock(product) < minStock, place a delayed order.
 * On success, append an automation operation linked to the order.
 * On insufficient cash (or other domain failure), skip that rule/store with no ops.
 */
export function runAutomation(
  state: SimulationState,
  options: RunAutomationOptions,
): SimulationState {
  let next = state

  for (const rule of state.automationRules) {
    if (!rule.enabled) continue

    for (const store of next.stores) {
      const stock = getStoreStockQuantity(
        next.stores.find((item) => item.id === store.id)!,
        rule.productId,
      )
      if (stock >= rule.minStock) continue

      const orderId = options.idFactory()
      const orderOpId = options.idFactory()
      try {
        next = placeOrder(next, {
          storeId: store.id,
          productId: rule.productId,
          quantity: rule.orderQty,
          at: options.at,
          operationId: orderOpId,
          orderId,
        })
      } catch (error) {
        if (error instanceof DomainError && error.code === 'INSUFFICIENT_CASH') {
          continue
        }
        throw error
      }

      const automationOp: AutomationOperation = {
        id: options.idFactory(),
        type: 'automation',
        storeId: store.id,
        createdAt: options.at,
        ruleId: rule.id,
        description: `Автозаказ: остаток ${rule.productId} < ${rule.minStock}, заказ ${rule.orderQty} шт. (прибудет завтра)`,
        relatedOperationId: orderOpId,
      }

      next = {
        ...next,
        operations: [...next.operations, automationOp],
      }
    }
  }

  return next
}
