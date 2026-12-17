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
  storeCashCents: number,
  currentQuantity: number,
  nextQuantity: number,
  unitCostCents: number,
): boolean {
  if (nextQuantity <= currentQuantity) return true
  const delta = nextQuantity - currentQuantity
  return storeCashCents >= delta * unitCostCents
}

function requireEditablePendingOrder(state: SimulationState, order: PendingOrder): void {
  if (!isPendingOrderEditable(state, order)) {
    throw new DomainError(
      'PENDING_ORDER_LOCKED',
      'После перехода на следующий день ожидающую поставку нельзя изменить или отменить',
    )
  }
}

function getStockQuantity(store: StoreState, productId: string): number {
  return store.stock.find((item) => item.productId === productId)?.quantity ?? 0
}

function setStockQuantity(store: StoreState, productId: string, quantity: number): StoreState {
  const withoutProduct = store.stock.filter((item) => item.productId !== productId)
  const stock = quantity > 0 ? [...withoutProduct, { productId, quantity }] : withoutProduct
  return { ...store, stock }
}

function withUpdatedStore(state: SimulationState, store: StoreState): SimulationState {
  return {
    ...state,
    stores: state.stores.map((item) => (item.id === store.id ? store : item)),
  }
}

function chargeStoreCash(
  store: StoreState,
  amountCents: number,
  productName: string,
  quantity: number,
): StoreState {
  if (store.cashCents < amountCents) {
    throw new DomainError(
      'INSUFFICIENT_CASH',
      `Недостаточно средств в кассе для заказа ${quantity} шт. «${productName}»`,
    )
  }
  return { ...store, cashCents: store.cashCents - amountCents }
}

function removeOrderOperationsForPending(
  operations: SimulationState['operations'],
  pendingOrderId: string,
): SimulationState['operations'] {
  return operations.filter((op) => !(op.type === 'order' && op.pendingOrderId === pendingOrderId))
}

function rewriteOrderOperationsToQuantity(
  state: SimulationState,
  pending: PendingOrder,
  quantity: number,
  at: string,
  operationId: string,
): SimulationState['operations'] {
  const without = removeOrderOperationsForPending(state.operations, pending.id)
  const totalCostCents = pending.unitCostCents * quantity
  const operation: OrderOperation = {
    id: operationId,
    type: 'order',
    storeId: pending.storeId,
    createdAt: at,
    productId: pending.productId,
    quantity,
    unitCostCents: pending.unitCostCents,
    totalCostCents,
    pendingOrderId: pending.id,
  }
  return [...without, operation]
}

/**
 * Places a purchase order: cash leaves immediately, stock arrives on arriveOnDay
 * (default: next simulation day). Same store+product merges into one pending line.
 */
export function placeOrder(state: SimulationState, input: PlaceOrderInput): SimulationState {
  requirePositiveQuantity(input.quantity)

  const arriveOnDay = input.arriveOnDay ?? state.day + 1
  requireArrivalDay(state, arriveOnDay)

  const store = findStore(state, input.storeId)
  const product = findProduct(state, input.productId)
  const totalCostCents = product.costCents * input.quantity
  const nextStore = chargeStoreCash(store, totalCostCents, product.name, input.quantity)

  const existing = state.pendingOrders.find(
    (order) => order.storeId === store.id && order.productId === product.id,
  )

  const operation: OrderOperation = {
    id: input.operationId,
    type: 'order',
    storeId: store.id,
    createdAt: input.at,
    productId: product.id,
    quantity: input.quantity,
    unitCostCents: product.costCents,
    totalCostCents,
    pendingOrderId: existing?.id ?? input.orderId,
  }

  if (existing) {
    const merged: PendingOrder = {
      ...existing,
      quantity: existing.quantity + input.quantity,
      totalCostCents: existing.totalCostCents + totalCostCents,
      // Keep existing arrival unless the caller explicitly chose a new day.
      arriveOnDay: input.arriveOnDay ?? existing.arriveOnDay,
    }

    return {
      ...withUpdatedStore(state, nextStore),
      pendingOrders: state.pendingOrders.map((order) =>
        order.id === existing.id ? merged : order,
      ),
      operations: [...state.operations, operation],
    }
  }

  const pending: PendingOrder = {
    id: input.orderId,
    storeId: store.id,
    productId: product.id,
    quantity: input.quantity,
    unitCostCents: product.costCents,
    totalCostCents,
    placedOnDay: state.day,
    arriveOnDay,
  }

  return {
    ...withUpdatedStore(state, nextStore),
    pendingOrders: [...state.pendingOrders, pending],
    operations: [...state.operations, operation],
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

  const store = findStore(state, pending.storeId)
  const product = findProduct(state, pending.productId)
  const delta = input.quantity - pending.quantity
  const deltaCost = pending.unitCostCents * Math.abs(delta)

  let nextStore = store
  let operations = state.operations

  if (delta > 0) {
    nextStore = chargeStoreCash(store, deltaCost, product.name, delta)
    const operation: OrderOperation = {
      id: input.operationId,
      type: 'order',
      storeId: pending.storeId,
      createdAt: input.at,
      productId: pending.productId,
      quantity: delta,
      unitCostCents: pending.unitCostCents,
      totalCostCents: deltaCost,
      pendingOrderId: pending.id,
    }
    operations = [...state.operations, operation]
  } else {
    nextStore = { ...store, cashCents: store.cashCents + deltaCost }
    operations = rewriteOrderOperationsToQuantity(
      state,
      pending,
      input.quantity,
      input.at,
      input.operationId,
    )
  }

  const updated: PendingOrder = {
    ...pending,
    quantity: input.quantity,
    totalCostCents: pending.unitCostCents * input.quantity,
  }

  return {
    ...withUpdatedStore(state, nextStore),
    pendingOrders: state.pendingOrders.map((order) => (order.id === pending.id ? updated : order)),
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

  const store = findStore(state, pending.storeId)
  const nextStore: StoreState = {
    ...store,
    cashCents: store.cashCents + pending.totalCostCents,
  }

  return {
    ...withUpdatedStore(state, nextStore),
    pendingOrders: state.pendingOrders.filter((order) => order.id !== pending.id),
    operations: removeOrderOperationsForPending(state.operations, pending.id),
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
    const nextStore = setStockQuantity(
      store,
      order.productId,
      getStockQuantity(store, order.productId) + order.quantity,
    )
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
