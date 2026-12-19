import { describe, expect, it } from 'vitest'
import { createTestSimulation, milkProduct } from '@/test/fixtures'
import {
  addStockToStore,
  consumeStockFifo,
  expirePerishableStock,
  getProductStockQuantity,
  getStoreTotalStockUnits,
  stockLot,
} from './inventory'

describe('inventory', () => {
  it('adds and sums stock lots per product', () => {
    let store = { id: 's1', name: 'S', stockLots: [] as { productId: string; quantity: number }[] }
    store = addStockToStore(store, milkProduct.id, 5)
    store = addStockToStore(store, milkProduct.id, 3, 10)
    expect(getProductStockQuantity(store, milkProduct.id)).toBe(8)
    expect(getStoreTotalStockUnits(store)).toBe(8)
    expect(store.stockLots).toHaveLength(2)
  })

  it('consumes perishable lots FIFO by expiry day', () => {
    const store = {
      id: 's1',
      name: 'S',
      stockLots: [
        stockLot(milkProduct.id, 2, 5),
        stockLot(milkProduct.id, 3, 8),
        stockLot(milkProduct.id, 1),
      ],
    }
    const next = consumeStockFifo(store, milkProduct.id, 4)
    expect(getProductStockQuantity(next, milkProduct.id)).toBe(2)
    expect(next.stockLots).toEqual([stockLot(milkProduct.id, 1, 8), stockLot(milkProduct.id, 1)])
  })

  it('expires lots when simulation day reaches shelf life', () => {
    const state = createTestSimulation({
      day: 10,
      catalog: [{ ...milkProduct, shelfLifeDays: 3 }],
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк',
          stockLots: [stockLot(milkProduct.id, 4, 10)],
        },
      ],
    })
    const next = expirePerishableStock(state, {
      at: '2026-01-10T12:00:00.000Z',
      idFactory: () => 'op-1',
    })
    expect(getProductStockQuantity(next.stores[0]!, milkProduct.id)).toBe(0)
    const writeoff = next.operations.find((op) => op.type === 'writeoff')
    expect(writeoff).toMatchObject({
      type: 'writeoff',
      productId: milkProduct.id,
      quantity: 4,
    })
  })

  it('does not expire non-perishable lots', () => {
    const state = createTestSimulation({
      day: 99,
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк',
          stockLots: [stockLot(milkProduct.id, 2)],
        },
      ],
    })
    const next = expirePerishableStock(state, {
      at: '2026-01-01T12:00:00.000Z',
      idFactory: () => 'op-1',
    })
    expect(getProductStockQuantity(next.stores[0]!, milkProduct.id)).toBe(2)
    expect(next.operations.some((op) => op.type === 'writeoff')).toBe(false)
  })
})
