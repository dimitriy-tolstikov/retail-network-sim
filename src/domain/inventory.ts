import { formatInteger } from './formatInteger'
import {
  type Product,
  type ProductId,
  type SimulationState,
  type StockLot,
  type StoreState,
  type WriteOffOperation,
} from './types'

export function stockLot(productId: ProductId, quantity: number, expiresOnDay?: number): StockLot {
  return expiresOnDay === undefined
    ? { productId, quantity }
    : { productId, quantity, expiresOnDay }
}

export function getProductStockQuantity(store: StoreState, productId: ProductId): number {
  return store.stockLots
    .filter((lot) => lot.productId === productId)
    .reduce((sum, lot) => sum + lot.quantity, 0)
}

export function getStoreTotalStockUnits(store: StoreState): number {
  return store.stockLots.reduce((sum, lot) => sum + lot.quantity, 0)
}

function sortLotsForFifo(lots: StockLot[]): StockLot[] {
  return [...lots].sort((a, b) => {
    const aExp = a.expiresOnDay ?? Number.POSITIVE_INFINITY
    const bExp = b.expiresOnDay ?? Number.POSITIVE_INFINITY
    if (aExp !== bExp) return aExp - bExp
    return a.productId.localeCompare(b.productId)
  })
}

export function addStockToStore(
  store: StoreState,
  productId: ProductId,
  quantity: number,
  expiresOnDay?: number,
): StoreState {
  if (quantity <= 0) return store

  if (expiresOnDay === undefined) {
    const existing = store.stockLots.find(
      (lot) => lot.productId === productId && lot.expiresOnDay === undefined,
    )
    if (existing) {
      return {
        ...store,
        stockLots: store.stockLots.map((lot) =>
          lot === existing ? { ...lot, quantity: lot.quantity + quantity } : lot,
        ),
      }
    }
    return {
      ...store,
      stockLots: [...store.stockLots, stockLot(productId, quantity)],
    }
  }

  return {
    ...store,
    stockLots: [...store.stockLots, stockLot(productId, quantity, expiresOnDay)],
  }
}

export function consumeStockFifo(
  store: StoreState,
  productId: ProductId,
  quantity: number,
): StoreState {
  let remaining = quantity
  const productLots = store.stockLots.filter((lot) => lot.productId === productId)
  const otherLots = store.stockLots.filter((lot) => lot.productId !== productId)
  const updated: StockLot[] = []

  for (const lot of sortLotsForFifo(productLots)) {
    if (remaining <= 0) {
      updated.push(lot)
      continue
    }
    if (lot.quantity <= remaining) {
      remaining -= lot.quantity
      continue
    }
    updated.push({ ...lot, quantity: lot.quantity - remaining })
    remaining = 0
  }

  return {
    ...store,
    stockLots: [...otherLots, ...updated.filter((lot) => lot.quantity > 0)],
  }
}

export function expiresOnDayForDelivery(day: number, product: Product): number | undefined {
  if (product.shelfLifeDays === undefined || product.shelfLifeDays <= 0) {
    return undefined
  }
  return day + product.shelfLifeDays
}

export interface ExpirePerishablesOptions {
  at: string
  idFactory: () => string
}

function findProduct(state: SimulationState, productId: ProductId): Product | undefined {
  return state.catalog.find((item) => item.id === productId)
}

/**
 * Removes expired lots (expiresOnDay <= current day) and logs write-off operations.
 */
export function expirePerishableStock(
  state: SimulationState,
  options: ExpirePerishablesOptions,
): SimulationState {
  let next = state
  const operations = [...state.operations]

  for (const store of state.stores) {
    const writeOffByProduct = new Map<ProductId, number>()
    const surviving: StockLot[] = []

    for (const lot of store.stockLots) {
      if (lot.expiresOnDay !== undefined && state.day >= lot.expiresOnDay) {
        writeOffByProduct.set(
          lot.productId,
          (writeOffByProduct.get(lot.productId) ?? 0) + lot.quantity,
        )
        continue
      }
      surviving.push(lot)
    }

    if (surviving.length !== store.stockLots.length) {
      next = {
        ...next,
        stores: next.stores.map((item) =>
          item.id === store.id ? { ...item, stockLots: surviving } : item,
        ),
      }
    }

    for (const [productId, qty] of writeOffByProduct) {
      const product = findProduct(state, productId)
      const name = product?.name ?? productId
      const operation: WriteOffOperation = {
        id: options.idFactory(),
        type: 'writeoff',
        storeId: store.id,
        createdAt: options.at,
        productId,
        quantity: qty,
        description: `Списание: просрочено ${formatInteger(qty)} шт. «${name}»`,
      }
      operations.push(operation)
    }
  }

  return operations.length === state.operations.length ? next : { ...next, operations }
}
