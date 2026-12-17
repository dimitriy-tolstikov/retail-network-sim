import {
  DomainError,
  type Product,
  type SaleOperation,
  type SimulationState,
  type StoreState,
  type WithdrawOperation,
} from './types'

export interface SaleInput {
  storeId: string
  productId: string
  quantity: number
  at: string
  operationId: string
}

export interface WithdrawInput {
  storeId: string
  amountCents: number
  at: string
  operationId: string
}

function requirePositiveQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new DomainError('INVALID_QUANTITY', 'Количество должно быть целым положительным числом')
  }
}

function requirePositiveAmount(amountCents: number): void {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new DomainError('INVALID_AMOUNT', 'Сумма должна быть целым положительным числом')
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

function getStockQuantity(store: StoreState, productId: string): number {
  return store.stock.find((item) => item.productId === productId)?.quantity ?? 0
}

function withUpdatedStore(state: SimulationState, store: StoreState): SimulationState {
  return {
    ...state,
    stores: state.stores.map((item) => (item.id === store.id ? store : item)),
  }
}

function setStockQuantity(store: StoreState, productId: string, quantity: number): StoreState {
  const withoutProduct = store.stock.filter((item) => item.productId !== productId)
  const stock = quantity > 0 ? [...withoutProduct, { productId, quantity }] : withoutProduct

  return { ...store, stock }
}

/**
 * Domain primitive for a sale. Used by day simulation only — not exposed as a manual UI action.
 */
export function applySale(state: SimulationState, input: SaleInput): SimulationState {
  requirePositiveQuantity(input.quantity)

  const store = findStore(state, input.storeId)
  const product = findProduct(state, input.productId)
  const available = getStockQuantity(store, product.id)

  if (available < input.quantity) {
    throw new DomainError(
      'INSUFFICIENT_STOCK',
      `Недостаточно остатка для продажи ${input.quantity} шт. «${product.name}»`,
    )
  }

  const totalRevenueCents = product.priceCents * input.quantity
  const nextStore = setStockQuantity(
    { ...store, cashCents: store.cashCents + totalRevenueCents },
    product.id,
    available - input.quantity,
  )

  const operation: SaleOperation = {
    id: input.operationId,
    type: 'sale',
    storeId: store.id,
    createdAt: input.at,
    productId: product.id,
    quantity: input.quantity,
    unitPriceCents: product.priceCents,
    totalRevenueCents,
  }

  return {
    ...withUpdatedStore(state, nextStore),
    operations: [...state.operations, operation],
  }
}

export function applyWithdraw(state: SimulationState, input: WithdrawInput): SimulationState {
  requirePositiveAmount(input.amountCents)

  const store = findStore(state, input.storeId)

  if (store.cashCents < input.amountCents) {
    throw new DomainError(
      'INSUFFICIENT_CASH',
      `Недостаточно средств в кассе для вывода ${input.amountCents} коп.`,
    )
  }

  const nextStore: StoreState = {
    ...store,
    cashCents: store.cashCents - input.amountCents,
  }

  const operation: WithdrawOperation = {
    id: input.operationId,
    type: 'withdraw',
    storeId: store.id,
    createdAt: input.at,
    amountCents: input.amountCents,
  }

  return {
    ...withUpdatedStore(state, nextStore),
    ownerCashCents: state.ownerCashCents + input.amountCents,
    operations: [...state.operations, operation],
  }
}
