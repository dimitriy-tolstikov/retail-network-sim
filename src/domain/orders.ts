import { getProductUnitOrderCostCents } from './adaptationConfig'
import { adjustCompanyCash } from './companyCash'
import { formatInteger } from './formatInteger'
import { addStockToStore, expiresOnDayForDelivery } from './inventory'
import {
  DomainError,
  type OrderOperation,
  type PendingOrder,
  type Product,
  type SimulationState,
  type StoreState,
  type SupplyOperation,
} from './types'

export interface PlaceOrderInput {
  storeId: string
  productId: string
  quantity: number
  /** Simulation day when stock arrives; defaults to day + 1. Must be > current day. */
  arriveOnDay?: number
  at: string
  operationId: string
  orderId: string
}

export interface UpdatePendingOrderQuantityInput {
  pendingOrderId: string
  quantity: number
  at: string
  operationId: string
}

export interface CancelPendingOrderInput {
  pendingOrderId: string
}

export interface DeliverPendingOrdersOptions {
  at: string
  idFactory: () => string
}

function requirePositiveQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new DomainError('INVALID_QUANTITY', 'Количество должно быть целым положительным числом')
  }
}

function requireArrivalDay(state: SimulationState, arriveOnDay: number): void {
  if (!Number.isInteger(arriveOnDay) || arriveOnDay <= state.day) {
    throw new DomainError(
      'INVALID_ARRIVAL_DAY',
      `День прибытия должен быть целым числом больше текущего дня (${state.day})`,
    )
  }
}

function findStore(state: SimulationState, storeId: string): StoreState {
  const store = state.stores.find((item) => item.id === storeId)
  if (!store) {
    throw new DomainError('STORE_NOT_FOUND', `Магазин ${storeId} не найден`)
  }
  return store
}

function findProduct(state: SimulationState, productId: string): Product {
  const product = state.catalog.find((item) => item.id === productId)
  if (!product) {
    throw new DomainError('PRODUCT_NOT_FOUND', `Товар ${productId} не найден`)
  }
  return product
}

function findPendingOrder(state: SimulationState, pendingOrderId: string): PendingOrder {
  const order = state.pendingOrders.find((item) => item.id === pendingOrderId)
  if (!order) {
    throw new DomainError(
      'PENDING_ORDER_NOT_FOUND',
      `Ожидающая поставка ${pendingOrderId} не найдена`,
    )
  }
  return order
}

/** Pending orders can be edited/cancelled only on the day they were placed. */
export function isPendingOrderEditable(state: SimulationState, order: PendingOrder): boolean {
  return order.placedOnDay === state.day && order.arriveOnDay > state.day
}

/** Decreasing quantity always fits; increasing requires cash for the extra units. */
export function isPendingQuantityChangeAffordable(
  companyBalanceCents: number,
  currentQuantity: number,
  nextQuantity: number,
  unitCostCents: number,
): boolean {
  if (nextQuantity <= currentQuantity) return true
  const delta = nextQuantity - currentQuantity
  return companyBalanceCents >= delta * unitCostCents
}

function requireEditablePendingOrder(state: SimulationState, order: PendingOrder): void {
  if (!isPendingOrderEditable(state, order)) {
    throw new DomainError(
      'PENDING_ORDER_LOCKED',
      'После перехода на следующий день ожидающую поставку нельзя изменить или отменить',
    )
  }
}

function withUpdatedStore(state: SimulationState, store: StoreState): SimulationState {
  return {
    ...state,
    stores: state.stores.map((item) => (item.id === store.id ? store : item)),
  }
}

function removeOrderOperationsForPending(
  operations: SimulationState['operations'],
  pendingOrderId: string,
): SimulationState['operations'] {
  return operations.filter((op) => !(op.type === 'order' && op.pendingOrderId === pendingOrderId))
}

/** Shares a recorded duty proportionally to a target cost (keeps duty ≤ cost). */
function dutyShareCents(dutyCents: number, costCents: number, targetCostCents: number): number {
  if (costCents <= 0) return 0
  return Math.round((dutyCents * targetCostCents) / costCents)
}

/** Duty and cost recorded by the order operations of one pending delivery. */
function pendingOrderDuty(
  state: SimulationState,
  pending: PendingOrder,
): { dutyCents: number; costCents: number } {
  let dutyCents = 0
  let costCents = 0
  for (const op of state.operations) {
    if (op.type === 'order' && op.pendingOrderId === pending.id) {
      dutyCents += op.dutyCents ?? 0
      costCents += op.totalCostCents
    }
  }
  return { dutyCents, costCents }
}

function rewriteOrderOperationsToQuantity(
  state: SimulationState,
  pending: PendingOrder,
  quantity: number,
  totalCostCents: number,
  at: string,
  operationId: string,
): SimulationState['operations'] {
  const removed = state.operations.filter(
    (op): op is OrderOperation => op.type === 'order' && op.pendingOrderId === pending.id,
  )
  const removedCostCents = removed.reduce((sum, op) => sum + op.totalCostCents, 0)
  const removedDutyCents = removed.reduce((sum, op) => sum + (op.dutyCents ?? 0), 0)
  const without = removeOrderOperationsForPending(state.operations, pending.id)
  const operation: OrderOperation = {
    id: operationId,
    type: 'order',
    storeId: pending.storeId,
    createdAt: at,
    productId: pending.productId,
    quantity,
    unitCostCents: pending.unitCostCents,
    totalCostCents,
    dutyCents: dutyShareCents(removedDutyCents, removedCostCents, totalCostCents),
    pendingOrderId: pending.id,
  }
  return [...without, operation]
}

/**
 * Places a purchase order: cash leaves immediately, stock arrives on arriveOnDay
 * (default: next simulation day). Lines merge only when store, product, arrival
 * day and landed unit cost all match, so a pending line never mixes money or dates.
 */
export function placeOrder(state: SimulationState, input: PlaceOrderInput): SimulationState {
  requirePositiveQuantity(input.quantity)

  const arriveOnDay = input.arriveOnDay ?? state.day + 1
  requireArrivalDay(state, arriveOnDay)

  const store = findStore(state, input.storeId)
  const product = findProduct(state, input.productId)
  const unitCostCents = getProductUnitOrderCostCents(state, product)
  const totalCostCents = unitCostCents * input.quantity
  const paid = adjustCompanyCash(
    state,
    -totalCostCents,
    `Недостаточно средств компании для заказа ${formatInteger(input.quantity)} шт. «${product.name}»`,
  )

  const existing = state.pendingOrders.find(
    (order) =>
      order.storeId === store.id &&
      order.productId === product.id &&
      order.arriveOnDay === arriveOnDay &&
      order.unitCostCents === unitCostCents,
  )

  const operation: OrderOperation = {
    id: input.operationId,
    type: 'order',
    storeId: store.id,
    createdAt: input.at,
    productId: product.id,
    quantity: input.quantity,
    unitCostCents,
    totalCostCents,
    dutyCents: (unitCostCents - product.costCents) * input.quantity,
    pendingOrderId: existing?.id ?? input.orderId,
  }

  if (existing) {
    const merged: PendingOrder = {
      ...existing,
      quantity: existing.quantity + input.quantity,
      totalCostCents: existing.totalCostCents + totalCostCents,
    }

    return {
      ...paid,
      pendingOrders: paid.pendingOrders.map((order) => (order.id === existing.id ? merged : order)),
      operations: [...paid.operations, operation],
    }
  }

  const pending: PendingOrder = {
    id: input.orderId,
    storeId: store.id,
    productId: product.id,
    quantity: input.quantity,
    unitCostCents,
    totalCostCents,
    placedOnDay: state.day,
    arriveOnDay,
  }

  return {
    ...paid,
    pendingOrders: [...paid.pendingOrders, pending],
    operations: [...paid.operations, operation],
  }
}

/**
 * Changes quantity of a still-editable pending order (same calendar day as placement).
 * Increase charges cash and appends an order op; decrease refunds and rewrites order ops.
 */
export function updatePendingOrderQuantity(
  state: SimulationState,
  input: UpdatePendingOrderQuantityInput,
): SimulationState {
  requirePositiveQuantity(input.quantity)

  const pending = findPendingOrder(state, input.pendingOrderId)
  requireEditablePendingOrder(state, pending)

  if (input.quantity === pending.quantity) return state

  findStore(state, pending.storeId)
  const product = findProduct(state, pending.productId)
  const delta = input.quantity - pending.quantity
  const deltaCost = pending.unitCostCents * Math.abs(delta)

  let next = state
  let operations = state.operations
  let nextTotalCostCents: number

  if (delta > 0) {
    next = adjustCompanyCash(
      state,
      -deltaCost,
      `Недостаточно средств компании для заказа ${formatInteger(delta)} шт. «${product.name}»`,
    )
    const { dutyCents, costCents } = pendingOrderDuty(state, pending)
    const operation: OrderOperation = {
      id: input.operationId,
      type: 'order',
      storeId: pending.storeId,
      createdAt: input.at,
      productId: pending.productId,
      quantity: delta,
      unitCostCents: pending.unitCostCents,
      totalCostCents: deltaCost,
      dutyCents: dutyShareCents(dutyCents, costCents, deltaCost),
      pendingOrderId: pending.id,
    }
    operations = [...next.operations, operation]
    nextTotalCostCents = pending.totalCostCents + deltaCost
  } else {
    next = adjustCompanyCash(state, deltaCost)
    nextTotalCostCents = pending.totalCostCents - deltaCost
    operations = rewriteOrderOperationsToQuantity(
      next,
      pending,
      input.quantity,
      nextTotalCostCents,
      input.at,
      input.operationId,
    )
  }

  const updated: PendingOrder = {
    ...pending,
    quantity: input.quantity,
    totalCostCents: nextTotalCostCents,
  }

  return {
    ...next,
    pendingOrders: next.pendingOrders.map((order) => (order.id === pending.id ? updated : order)),
    operations,
  }
}

/** Cancels a still-editable pending order and refunds its paid cost. */
export function cancelPendingOrder(
  state: SimulationState,
  input: CancelPendingOrderInput,
): SimulationState {
  const pending = findPendingOrder(state, input.pendingOrderId)
  requireEditablePendingOrder(state, pending)

  findStore(state, pending.storeId)
  const refunded = adjustCompanyCash(state, pending.totalCostCents)

  return {
    ...refunded,
    pendingOrders: refunded.pendingOrders.filter((order) => order.id !== pending.id),
    operations: removeOrderOperationsForPending(refunded.operations, pending.id),
  }
}

/**
 * Delivers pending orders whose arriveOnDay <= current day.
 * Stock increases; cash was already charged on placeOrder.
 */
export function deliverPendingOrders(
  state: SimulationState,
  options: DeliverPendingOrdersOptions,
): SimulationState {
  const due = state.pendingOrders.filter((order) => order.arriveOnDay <= state.day)
  if (due.length === 0) return state

  const remaining = state.pendingOrders.filter((order) => order.arriveOnDay > state.day)
  let next = { ...state, pendingOrders: remaining }

  for (const order of due) {
    const store = findStore(next, order.storeId)
    const product = findProduct(next, order.productId)
    const expiresOnDay = expiresOnDayForDelivery(next.day, product)
    const nextStore = addStockToStore(store, order.productId, order.quantity, expiresOnDay)
    next = withUpdatedStore(next, nextStore)

    const operation: SupplyOperation = {
      id: options.idFactory(),
      type: 'supply',
      storeId: order.storeId,
      createdAt: options.at,
      productId: order.productId,
      quantity: order.quantity,
      unitCostCents: order.unitCostCents,
      totalCostCents: order.totalCostCents,
      pendingOrderId: order.id,
    }

    next = {
      ...next,
      operations: [...next.operations, operation],
    }
  }

  return next
}
