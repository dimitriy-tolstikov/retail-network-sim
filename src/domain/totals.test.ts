import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { applySale, applyWithdraw } from './operations'
import { placeOrder } from './orders'
import { computePeriodTotals, reconcileCompanyCash, reconcileOwnerCash } from './totals'
import type { Product, SimulationState, StoreState } from './types'

const milk: Product = {
  id: 'prod-milk',
  name: 'Milk',
  costCents: 80,
  priceCents: 120,
}

function createState(
  options: {
    companyCashCents?: number
    store?: Partial<StoreState>
  } = {},
): SimulationState {
  const { companyCashCents = 10_000, store = {} } = options
  return createTestSimulation({
    companyCashCents,
    catalog: [milk],
    adaptation: {
      baselineDemand: { [milk.id]: 5 },
      demandMultipliers: { [milk.id]: 1 },
    },
    stores: [
      {
        id: 'store-1',
        name: 'Stall #1',
        stockLots: [],
        ...store,
      },
    ],
  })
}

const emptyTotals = {
  revenueCents: 0,
  supplyCostCents: 0,
  rentCents: 0,
  storageCents: 0,
  upgradeCents: 0,
  registerCents: 0,
  withdrawnCents: 0,
  saleCount: 0,
  orderCount: 0,
  supplyCount: 0,
}

describe('computePeriodTotals', () => {
  it('returns zeros when there are no operations', () => {
    expect(computePeriodTotals(createState())).toEqual(emptyTotals)
  })

  it('sums revenue, order cost, and withdrawals across operations', () => {
    let state = createState()
    state = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-s1',
      orderId: 'pending-1',
    })
    state = {
      ...state,
      stores: state.stores.map((s) =>
        s.id === 'store-1' ? { ...s, stockLots: [{ productId: milk.id, quantity: 10 }] } : s,
      ),
    }
    state = applySale(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 3,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-sale1',
    })
    state = applyWithdraw(state, {
      storeId: 'store-1',
      amountCents: 200,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-w1',
    })

    expect(computePeriodTotals(state)).toEqual({
      ...emptyTotals,
      revenueCents: 360,
      supplyCostCents: 800,
      withdrawnCents: 200,
      saleCount: 1,
      orderCount: 1,
    })
  })

  it('filters operations by inclusive ISO date range', () => {
    let state = createState()
    state = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 5,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-early',
      orderId: 'pending-early',
    })
    state = {
      ...state,
      stores: state.stores.map((s) =>
        s.id === 'store-1' ? { ...s, stockLots: [{ productId: milk.id, quantity: 5 }] } : s,
      ),
    }
    state = applySale(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 2,
      at: '2026-01-02T10:00:00.000Z',
      operationId: 'op-mid',
    })
    state = applyWithdraw(state, {
      storeId: 'store-1',
      amountCents: 50,
      at: '2026-01-03T10:00:00.000Z',
      operationId: 'op-late',
    })

    expect(
      computePeriodTotals(state, '2026-01-02T00:00:00.000Z', '2026-01-02T23:59:59.000Z'),
    ).toEqual({
      ...emptyTotals,
      revenueCents: 240,
      saleCount: 1,
    })
  })

  it('ignores automation operations for money totals', () => {
    const state = createState()
    state.operations = [
      {
        id: 'op-auto',
        type: 'automation',
        storeId: 'store-1',
        createdAt: '2026-01-01T09:00:00.000Z',
        ruleId: 'rule-1',
        description: 'Автозаказ',
      },
    ]

    expect(computePeriodTotals(state)).toEqual(emptyTotals)
  })
})

describe('reconcileCompanyCash', () => {
  it('reconstructs opening as actual − effects so expected equals actual (MVP)', () => {
    let state = createState({ companyCashCents: 10_000 })
    state = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-s1',
      orderId: 'pending-1',
    })
    state = {
      ...state,
      stores: state.stores.map((s) =>
        s.id === 'store-1' ? { ...s, stockLots: [{ productId: milk.id, quantity: 10 }] } : s,
      ),
    }
    state = applySale(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 2,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-sale1',
    })
    state = applyWithdraw(state, {
      storeId: 'store-1',
      amountCents: 100,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-w1',
    })

    // net effects: -800 + 240 - 100 = -660; actual = 9340; opening = actual - effects
    const result = reconcileCompanyCash(state)

    expect(result.openingCashCents).toBe(10_000)
    expect(result.effectsCents).toBe(-660)
    expect(result.expectedCashCents).toBe(9_340)
    expect(result.actualCashCents).toBe(9_340)
    expect(result.ok).toBe(true)
  })

  it('derives opening from current cash even if cash was mutated outside ops', () => {
    let state = createState({ companyCashCents: 10_000 })
    state = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 5,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-s1',
      orderId: 'pending-1',
    })
    state = { ...state, companyCashCents: state.companyCashCents + 999 }

    const result = reconcileCompanyCash(state)

    expect(result.effectsCents).toBe(-400)
    expect(result.openingCashCents).toBe(result.actualCashCents - result.effectsCents)
    expect(result.expectedCashCents).toBe(result.actualCashCents)
    expect(result.ok).toBe(true)
  })
})

describe('reconcileOwnerCash', () => {
  it('reconciles owner cash from withdraw operations', () => {
    let state = createState({ companyCashCents: 10_000 })
    state = applyWithdraw(state, {
      storeId: 'store-1',
      amountCents: 300,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-w1',
    })
    state = applyWithdraw(state, {
      storeId: 'store-1',
      amountCents: 200,
      at: '2026-01-01T13:00:00.000Z',
      operationId: 'op-w2',
    })

    const result = reconcileOwnerCash(state)

    expect(result.openingCashCents).toBe(0)
    expect(result.effectsCents).toBe(500)
    expect(result.expectedCashCents).toBe(500)
    expect(result.actualCashCents).toBe(500)
    expect(result.ok).toBe(true)
  })
})
