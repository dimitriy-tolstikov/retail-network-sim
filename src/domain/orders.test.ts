import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { setAdaptationEconomy, updateCatalogProduct } from './adaptationConfig'
import {
  cancelPendingOrder,
  deliverPendingOrders,
  isPendingQuantityChangeAffordable,
  placeOrder,
  updatePendingOrderQuantity,
} from './orders'
import { DomainError, type OrderOperation } from './types'

const milk = {
  id: 'prod-milk',
  name: 'Молоко',
  costCents: 7_000,
  priceCents: 10_000,
}

const bread = {
  id: 'prod-bread',
  name: 'Хлеб',
  costCents: 3_000,
  priceCents: 5_000,
}

function makeState() {
  return createTestSimulation({
    day: 3,
    companyCashCents: 500_000,
    catalog: [milk, bread],
    adaptation: {
      baselineDemand: { [milk.id]: 5, [bread.id]: 3 },
      demandMultipliers: { [milk.id]: 1, [bread.id]: 1 },
    },
    stores: [
      {
        id: 'store-1',
        name: 'Ларёк №1',
        stockLots: [],
      },
    ],
  })
}

describe('placeOrder', () => {
  it('deducts cash immediately and queues delivery for the next day', () => {
    const next = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    expect(next.companyCashCents).toBe(500_000 - 70_000)
    expect(next.stores[0]?.stockLots).toEqual([])
    expect(next.pendingOrders).toEqual([
      {
        id: 'pending-1',
        storeId: 'store-1',
        productId: milk.id,
        quantity: 10,
        unitCostCents: 7_000,
        totalCostCents: 70_000,
        placedOnDay: 3,
        arriveOnDay: 4,
      },
    ])
    expect(next.operations[0]).toMatchObject({
      id: 'op-order-1',
      type: 'order',
      quantity: 10,
      totalCostCents: 70_000,
    })
  })

  it('records duty paid on top of base catalog cost', () => {
    const state = setAdaptationEconomy(makeState(), { supplyDutyRate: 0.1 })

    const next = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    expect(next.operations[0]).toMatchObject({
      unitCostCents: 7_700,
      totalCostCents: 77_000,
      dutyCents: 7_000,
    })
  })

  it('rejects order when company cash is insufficient', () => {
    const state = createTestSimulation({
      catalog: [milk],
      companyCashCents: 1_000,
      stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
    })

    expect(() =>
      placeOrder(state, {
        storeId: 'store-1',
        productId: milk.id,
        quantity: 10,
        at: '2026-01-01T10:00:00.000Z',
        operationId: 'op-order-1',
        orderId: 'pending-1',
      }),
    ).toThrow(DomainError)
  })

  it('queues delivery for a chosen future day', () => {
    const next = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 5,
      arriveOnDay: 7,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    expect(next.pendingOrders[0]).toMatchObject({
      quantity: 5,
      arriveOnDay: 7,
      placedOnDay: 3,
    })
  })

  it('rejects arrival day that is not after the current day', () => {
    expect(() =>
      placeOrder(makeState(), {
        storeId: 'store-1',
        productId: milk.id,
        quantity: 5,
        arriveOnDay: 3,
        at: '2026-01-01T10:00:00.000Z',
        operationId: 'op-order-1',
        orderId: 'pending-1',
      }),
    ).toThrow(DomainError)
  })

  it('merges into an existing pending order for the same store and product', () => {
    const first = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    const next = placeOrder(first, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 5,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-order-2',
      orderId: 'pending-unused',
    })

    expect(next.pendingOrders).toHaveLength(1)
    expect(next.pendingOrders[0]).toMatchObject({
      id: 'pending-1',
      quantity: 15,
      totalCostCents: 105_000,
      arriveOnDay: 4,
    })
    expect(next.companyCashCents).toBe(500_000 - 105_000)
    expect(next.operations).toHaveLength(2)
    expect(next.operations[1]).toMatchObject({
      type: 'order',
      quantity: 5,
      pendingOrderId: 'pending-1',
    })
  })

  it('keeps separate pending orders when arrival days differ', () => {
    const first = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 5,
      arriveOnDay: 5,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    const next = placeOrder(first, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 3,
      arriveOnDay: 4,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-order-2',
      orderId: 'pending-2',
    })

    expect(next.pendingOrders).toHaveLength(2)
    expect(next.pendingOrders.find((order) => order.id === 'pending-1')).toMatchObject({
      quantity: 5,
      arriveOnDay: 5,
      totalCostCents: 35_000,
    })
    expect(next.pendingOrders.find((order) => order.id === 'pending-2')).toMatchObject({
      quantity: 3,
      arriveOnDay: 4,
      totalCostCents: 21_000,
    })
    expect(next.operations[1]).toMatchObject({ pendingOrderId: 'pending-2' })
  })

  it('keeps separate pending orders when the unit cost changed', () => {
    const first = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 1,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    const repriced = updateCatalogProduct(first, milk.id, {
      costCents: 14_000,
      priceCents: 20_000,
    })

    const next = placeOrder(repriced, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 1,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-order-2',
      orderId: 'pending-2',
    })

    expect(next.pendingOrders).toHaveLength(2)
    for (const pending of next.pendingOrders) {
      expect(pending.totalCostCents).toBe(pending.unitCostCents * pending.quantity)
    }
    const orderOps = next.operations.filter((op): op is OrderOperation => op.type === 'order')
    expect(orderOps).toHaveLength(2)
    for (const pending of next.pendingOrders) {
      const paidForPending = orderOps
        .filter((op) => op.pendingOrderId === pending.id)
        .reduce((sum, op) => sum + op.totalCostCents, 0)
      expect(paidForPending).toBe(pending.totalCostCents)
    }
  })

  it('still merges orders with the same store, product, arrival day and unit cost', () => {
    const first = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      arriveOnDay: 5,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    const next = placeOrder(first, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 5,
      arriveOnDay: 5,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-order-2',
      orderId: 'pending-unused',
    })

    expect(next.pendingOrders).toHaveLength(1)
    expect(next.pendingOrders[0]).toMatchObject({
      id: 'pending-1',
      quantity: 15,
      arriveOnDay: 5,
      totalCostCents: 105_000,
    })
    expect(next.operations[1]).toMatchObject({ pendingOrderId: 'pending-1' })
  })

  it('keeps separate pending orders for different products', () => {
    const first = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 2,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    const next = placeOrder(first, {
      storeId: 'store-1',
      productId: bread.id,
      quantity: 3,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-order-2',
      orderId: 'pending-2',
    })

    expect(next.pendingOrders).toHaveLength(2)
  })
})

describe('isPendingQuantityChangeAffordable', () => {
  it('allows decreases regardless of cash', () => {
    expect(isPendingQuantityChangeAffordable(0, 10, 1, 100)).toBe(true)
  })

  it('requires cash for quantity increases', () => {
    expect(isPendingQuantityChangeAffordable(500, 10, 15, 100)).toBe(true)
    expect(isPendingQuantityChangeAffordable(499, 10, 15, 100)).toBe(false)
  })
})

describe('updatePendingOrderQuantity', () => {
  it('increases quantity and charges the difference while delivery is still pending', () => {
    const ordered = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    const next = updatePendingOrderQuantity(ordered, {
      pendingOrderId: 'pending-1',
      quantity: 12,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-order-2',
    })

    expect(next.pendingOrders[0]).toMatchObject({ quantity: 12, totalCostCents: 84_000 })
    expect(next.companyCashCents).toBe(500_000 - 84_000)
    expect(next.operations[1]).toMatchObject({ type: 'order', quantity: 2 })
  })

  it('decreases quantity and refunds the difference while delivery is still pending', () => {
    const ordered = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    const next = updatePendingOrderQuantity(ordered, {
      pendingOrderId: 'pending-1',
      quantity: 4,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-order-2',
    })

    expect(next.pendingOrders[0]).toMatchObject({ quantity: 4, totalCostCents: 28_000 })
    expect(next.companyCashCents).toBe(500_000 - 28_000)
    expect(next.operations.filter((op) => op.type === 'order')).toHaveLength(1)
    expect(next.operations[0]).toMatchObject({ quantity: 4, totalCostCents: 28_000 })
  })

  it('keeps duty proportional when reducing a pending order', () => {
    const state = setAdaptationEconomy(makeState(), { supplyDutyRate: 0.1 })
    const ordered = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    const next = updatePendingOrderQuantity(ordered, {
      pendingOrderId: 'pending-1',
      quantity: 4,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-order-2',
    })

    expect(next.operations.filter((op) => op.type === 'order')).toHaveLength(1)
    expect(next.operations[0]).toMatchObject({
      quantity: 4,
      totalCostCents: 30_800,
      dutyCents: 2_800,
    })
  })

  it('updates only the targeted pending order when several exist for one product', () => {
    const first = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 5,
      arriveOnDay: 5,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })
    const second = placeOrder(first, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 3,
      arriveOnDay: 4,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-order-2',
      orderId: 'pending-2',
    })

    const next = updatePendingOrderQuantity(second, {
      pendingOrderId: 'pending-2',
      quantity: 4,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-order-3',
    })

    expect(next.pendingOrders.find((order) => order.id === 'pending-1')).toMatchObject({
      quantity: 5,
      totalCostCents: 35_000,
    })
    expect(next.pendingOrders.find((order) => order.id === 'pending-2')).toMatchObject({
      quantity: 4,
      totalCostCents: 28_000,
    })
    expect(next.companyCashCents).toBe(500_000 - 35_000 - 28_000)
  })

  it('rejects edits after the simulation day has advanced past placement day', () => {
    const ordered = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 5,
      arriveOnDay: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    const advanced = { ...ordered, day: 4 }

    expect(() =>
      updatePendingOrderQuantity(advanced, {
        pendingOrderId: 'pending-1',
        quantity: 8,
        at: '2026-01-02T10:00:00.000Z',
        operationId: 'op-order-2',
      }),
    ).toThrow(DomainError)
  })
})

describe('cancelPendingOrder', () => {
  it('refunds cash and removes the pending delivery while still editable', () => {
    const ordered = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    const next = cancelPendingOrder(ordered, { pendingOrderId: 'pending-1' })

    expect(next.pendingOrders).toEqual([])
    expect(next.companyCashCents).toBe(500_000)
    expect(next.operations.filter((op) => op.type === 'order')).toHaveLength(0)
  })

  it('cancels only the targeted pending order and refunds its cost', () => {
    const first = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 5,
      arriveOnDay: 5,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })
    const second = placeOrder(first, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 3,
      arriveOnDay: 4,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-order-2',
      orderId: 'pending-2',
    })

    const next = cancelPendingOrder(second, { pendingOrderId: 'pending-2' })

    expect(next.pendingOrders).toHaveLength(1)
    expect(next.pendingOrders[0]).toMatchObject({
      id: 'pending-1',
      quantity: 5,
      totalCostCents: 35_000,
    })
    expect(next.companyCashCents).toBe(500_000 - 35_000)
    expect(next.operations.filter((op) => op.type === 'order')).toHaveLength(1)
  })

  it('rejects cancel after the simulation day has advanced past placement day', () => {
    const ordered = placeOrder(makeState(), {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 5,
      arriveOnDay: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-1',
      orderId: 'pending-1',
    })

    const advanced = { ...ordered, day: 4 }

    expect(() => cancelPendingOrder(advanced, { pendingOrderId: 'pending-1' })).toThrow(DomainError)
  })
})

describe('deliverPendingOrders', () => {
  it('adds stock for orders due today without changing cash again', () => {
    const state = createTestSimulation({
      day: 4,
      catalog: [milk],
      pendingOrders: [
        {
          id: 'pending-1',
          storeId: 'store-1',
          productId: milk.id,
          quantity: 10,
          unitCostCents: 7_000,
          totalCostCents: 70_000,
          placedOnDay: 3,
          arriveOnDay: 4,
        },
      ],
      companyCashCents: 30_000,
      stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
    })

    let n = 0
    const next = deliverPendingOrders(state, {
      at: '2026-01-02T08:00:00.000Z',
      idFactory: () => `id-${++n}`,
    })

    expect(next.companyCashCents).toBe(30_000)
    expect(next.stores[0]?.stockLots).toEqual([{ productId: milk.id, quantity: 10 }])
    expect(next.pendingOrders).toEqual([])
    expect(next.operations[0]).toMatchObject({
      type: 'supply',
      quantity: 10,
      totalCostCents: 70_000,
    })
  })

  it('leaves future orders pending', () => {
    const state = createTestSimulation({
      day: 3,
      catalog: [milk],
      pendingOrders: [
        {
          id: 'pending-1',
          storeId: 'store-1',
          productId: milk.id,
          quantity: 5,
          unitCostCents: 7_000,
          totalCostCents: 35_000,
          placedOnDay: 3,
          arriveOnDay: 4,
        },
      ],
      companyCashCents: 30_000,
      stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
    })

    const next = deliverPendingOrders(state, {
      at: '2026-01-01T08:00:00.000Z',
      idFactory: () => 'id-1',
    })

    expect(next.pendingOrders).toHaveLength(1)
    expect(next.stores[0]?.stockLots).toEqual([])
    expect(next.operations).toHaveLength(0)
  })

  it('delivers same-product pending orders each on its own arrival day', () => {
    const state = createTestSimulation({
      day: 4,
      catalog: [milk],
      pendingOrders: [
        {
          id: 'pending-early',
          storeId: 'store-1',
          productId: milk.id,
          quantity: 5,
          unitCostCents: 7_000,
          totalCostCents: 35_000,
          placedOnDay: 3,
          arriveOnDay: 4,
        },
        {
          id: 'pending-late',
          storeId: 'store-1',
          productId: milk.id,
          quantity: 3,
          unitCostCents: 7_000,
          totalCostCents: 21_000,
          placedOnDay: 3,
          arriveOnDay: 6,
        },
      ],
      companyCashCents: 30_000,
      stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
    })

    let n = 0
    const day4 = deliverPendingOrders(state, {
      at: '2026-01-02T08:00:00.000Z',
      idFactory: () => `id-${++n}`,
    })

    expect(day4.pendingOrders).toEqual([expect.objectContaining({ id: 'pending-late' })])
    expect(day4.stores[0]?.stockLots).toEqual([{ productId: milk.id, quantity: 5 }])

    const day6 = deliverPendingOrders(
      { ...day4, day: 6 },
      {
        at: '2026-01-04T08:00:00.000Z',
        idFactory: () => `id-${++n}`,
      },
    )

    expect(day6.pendingOrders).toEqual([])
    expect(day6.stores[0]?.stockLots).toEqual([{ productId: milk.id, quantity: 8 }])
  })
})
