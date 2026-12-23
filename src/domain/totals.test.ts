import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { setAdaptationEconomy } from './adaptationConfig'
import { applySale, applyWithdraw } from './operations'
import { placeOrder } from './orders'
import {
  computePeriodTotals,
  computeProductPeriodTotals,
  reconcileCompanyCash,
  reconcileOwnerCash,
} from './totals'
import type { CashLedger, Product, SimulationState, StoreState } from './types'

const milk: Product = {
  id: 'prod-milk',
  name: 'Milk',
  costCents: 80,
  priceCents: 120,
}

const bread: Product = {
  id: 'prod-bread',
  name: 'Bread',
  costCents: 50,
  priceCents: 100,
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
  grossRevenueCents: 0,
  taxCents: 0,
  supplyCostCents: 0,
  dutyCents: 0,
  rentCents: 0,
  storageCents: 0,
  upgradeCents: 0,
  registerCents: 0,
  withdrawnCents: 0,
  saleCount: 0,
  orderCount: 0,
  supplyCount: 0,
}

function createLedger(
  company: Partial<CashLedger['company']> = {},
  owner: Partial<CashLedger['owner']> = {},
): CashLedger {
  return {
    company: { openingCents: 0, archivedEffectCents: 0, ...company },
    owner: { openingCents: 0, archivedEffectCents: 0, ...owner },
  }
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
      grossRevenueCents: 360,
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
      grossRevenueCents: 240,
      saleCount: 1,
    })
  })

  it('separates gross revenue, tax, and supply duty', () => {
    let state = setAdaptationEconomy(createState(), { salesTaxRate: 0.2, supplyDutyRate: 0.1 })
    state = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order',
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
      operationId: 'op-sale',
    })

    const totals = computePeriodTotals(state)

    expect(totals).toMatchObject({
      // landed unit cost = round(80 × 1.1) = 88 → 880 for 10 units, duty 80
      supplyCostCents: 880,
      dutyCents: 80,
      // gross = 120 × 3 = 360, tax 20% = 72, net = 288
      grossRevenueCents: 360,
      taxCents: 72,
      revenueCents: 288,
    })
  })

  it('filters operations by store', () => {
    let state: SimulationState = {
      ...createState(),
      stores: [
        { id: 'store-1', name: 'Stall #1', stockLots: [] },
        { id: 'store-2', name: 'Stall #2', stockLots: [] },
      ],
    }
    state = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 2,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-1',
      orderId: 'pending-1',
    })
    state = placeOrder(state, {
      storeId: 'store-2',
      productId: milk.id,
      quantity: 3,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-2',
      orderId: 'pending-2',
    })

    expect(computePeriodTotals(state, undefined, undefined, 'store-2')).toMatchObject({
      supplyCostCents: 240,
      orderCount: 1,
    })
    expect(computePeriodTotals(state, undefined, undefined, 'store-1')).toMatchObject({
      supplyCostCents: 160,
      orderCount: 1,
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

describe('computeProductPeriodTotals', () => {
  function withStock(state: SimulationState, productId: string, quantity: number): SimulationState {
    return {
      ...state,
      stores: state.stores.map((store) => ({
        ...store,
        stockLots: [...store.stockLots, { productId, quantity }],
      })),
    }
  }

  it('aggregates sales and orders per SKU, sorted by net revenue', () => {
    let state: SimulationState = { ...createState(), catalog: [milk, bread] }
    state = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order-milk',
      orderId: 'pending-milk',
    })
    state = placeOrder(state, {
      storeId: 'store-1',
      productId: bread.id,
      quantity: 4,
      at: '2026-01-01T10:30:00.000Z',
      operationId: 'op-order-bread',
      orderId: 'pending-bread',
    })
    state = withStock(state, milk.id, 10)
    state = withStock(state, bread.id, 4)
    state = applySale(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 3,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-sale-milk',
    })
    state = applySale(state, {
      storeId: 'store-1',
      productId: bread.id,
      quantity: 2,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-sale-bread',
    })

    expect(computeProductPeriodTotals(state)).toEqual([
      {
        productId: milk.id,
        unitsSold: 3,
        grossRevenueCents: 360,
        netRevenueCents: 360,
        taxCents: 0,
        orderCostCents: 800,
        dutyCents: 0,
        orderUnits: 10,
      },
      {
        productId: bread.id,
        unitsSold: 2,
        grossRevenueCents: 200,
        netRevenueCents: 200,
        taxCents: 0,
        orderCostCents: 200,
        dutyCents: 0,
        orderUnits: 4,
      },
    ])
  })

  it('splits tax and duty per SKU', () => {
    let state = setAdaptationEconomy(createState(), {
      salesTaxRate: 0.2,
      supplyDutyRate: 0.1,
    })
    state = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 10,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-order',
      orderId: 'pending-1',
    })
    state = withStock(state, milk.id, 10)
    state = applySale(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 2,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-sale',
    })

    expect(computeProductPeriodTotals(state)).toEqual([
      {
        productId: milk.id,
        unitsSold: 2,
        // gross = 120 × 2, tax 20 %, net = 192
        grossRevenueCents: 240,
        netRevenueCents: 192,
        taxCents: 48,
        // landed = round(80 × 1.1) = 88 → 880, duty (88 − 80) × 10 = 80
        orderCostCents: 880,
        dutyCents: 80,
        orderUnits: 10,
      },
    ])
  })

  it('filters by period and store', () => {
    let state: SimulationState = {
      ...createState(),
      stores: [
        { id: 'store-1', name: 'Stall #1', stockLots: [] },
        { id: 'store-2', name: 'Stall #2', stockLots: [] },
      ],
    }
    state = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 2,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'op-early',
      orderId: 'pending-early',
    })
    state = placeOrder(state, {
      storeId: 'store-2',
      productId: milk.id,
      quantity: 3,
      at: '2026-01-05T10:00:00.000Z',
      operationId: 'op-late',
      orderId: 'pending-late',
    })

    const byPeriod = computeProductPeriodTotals(
      state,
      '2026-01-02T00:00:00.000Z',
      '2026-01-06T00:00:00.000Z',
    )
    expect(byPeriod).toHaveLength(1)
    expect(byPeriod[0]).toMatchObject({ orderUnits: 3, orderCostCents: 240 })

    const byStoreAndPeriod = computeProductPeriodTotals(
      state,
      '2026-01-02T00:00:00.000Z',
      '2026-01-06T00:00:00.000Z',
      'store-2',
    )
    expect(byStoreAndPeriod).toHaveLength(1)
    expect(byStoreAndPeriod[0]?.orderUnits).toBe(3)

    expect(
      computeProductPeriodTotals(
        state,
        '2026-01-02T00:00:00.000Z',
        '2026-01-06T00:00:00.000Z',
        'store-1',
      ),
    ).toEqual([])
  })

  it('breaks net revenue ties by order cost descending', () => {
    const state = createTestSimulation({
      catalog: [milk, bread],
      operations: [
        {
          id: 'sale-milk',
          type: 'sale',
          storeId: 'store-1',
          createdAt: '2026-01-01T10:00:00.000Z',
          productId: milk.id,
          quantity: 1,
          unitPriceCents: 100,
          totalRevenueCents: 100,
          taxCents: 0,
        },
        {
          id: 'order-milk',
          type: 'order',
          storeId: 'store-1',
          createdAt: '2026-01-01T11:00:00.000Z',
          productId: milk.id,
          quantity: 1,
          unitCostCents: 500,
          totalCostCents: 500,
          dutyCents: 0,
          pendingOrderId: 'pending-milk',
        },
        {
          id: 'sale-bread',
          type: 'sale',
          storeId: 'store-1',
          createdAt: '2026-01-01T12:00:00.000Z',
          productId: bread.id,
          quantity: 1,
          unitPriceCents: 100,
          totalRevenueCents: 100,
          taxCents: 0,
        },
        {
          id: 'order-bread',
          type: 'order',
          storeId: 'store-1',
          createdAt: '2026-01-01T13:00:00.000Z',
          productId: bread.id,
          quantity: 1,
          unitCostCents: 900,
          totalCostCents: 900,
          dutyCents: 0,
          pendingOrderId: 'pending-bread',
        },
      ],
    })

    expect(computeProductPeriodTotals(state).map((row) => row.productId)).toEqual([
      bread.id,
      milk.id,
    ])
  })

  it('returns an empty list when there are no product operations in the period', () => {
    let state = createState()
    state = applyWithdraw(state, {
      storeId: 'store-1',
      amountCents: 100,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-w1',
    })

    expect(computeProductPeriodTotals(state)).toEqual([])
  })
})

describe('reconcileCompanyCash', () => {
  function buildCompanyState(): SimulationState {
    let state = createState({ companyCashCents: 10_000 })
    state = { ...state, cashLedger: createLedger({ openingCents: 10_000 }) }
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
    return state
  }

  it('checks saved operations against the ledger anchor', () => {
    const result = reconcileCompanyCash(buildCompanyState())

    // net effects: -800 + 240 - 100 = -660; opening 10 000 → expected 9 340
    expect(result).toMatchObject({
      verifiable: true,
      openingCashCents: 10_000,
      archivedEffectsCents: 0,
      manualAdjustmentsCents: 0,
      effectsCents: -660,
      expectedCashCents: 9_340,
      actualCashCents: 9_340,
      differenceCents: 0,
      ok: true,
    })
  })

  it('detects a discrepancy when cash changes outside operations', () => {
    const state = buildCompanyState()
    const tampered = { ...state, companyCashCents: state.companyCashCents + 999 }

    const result = reconcileCompanyCash(tampered)

    expect(result.verifiable).toBe(true)
    expect(result.expectedCashCents).toBe(9_340)
    expect(result.actualCashCents).toBe(10_339)
    expect(result.differenceCents).toBe(999)
    expect(result.ok).toBe(false)
  })

  it('includes effects of operations archived by pruning', () => {
    const state = {
      ...createState({ companyCashCents: 9_500 }),
      cashLedger: createLedger({ openingCents: 10_000, archivedEffectCents: -500 }),
    }

    const result = reconcileCompanyCash(state)

    expect(result).toMatchObject({
      verifiable: true,
      openingCashCents: 10_000,
      archivedEffectsCents: -500,
      expectedCashCents: 9_500,
      actualCashCents: 9_500,
      ok: true,
    })
  })

  it('reports legacy states without a ledger as unverifiable instead of ok', () => {
    const result = reconcileCompanyCash(createState({ companyCashCents: 10_000 }))

    expect(result.verifiable).toBe(false)
    expect(result.ok).toBe(false)
    expect(result.actualCashCents).toBe(10_000)
  })
})

describe('reconcileOwnerCash', () => {
  it('reconciles owner cash from withdraw operations and the ledger', () => {
    let state = createState({ companyCashCents: 10_000 })
    state = { ...state, cashLedger: createLedger({ openingCents: 10_000 }) }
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

    expect(result).toMatchObject({
      verifiable: true,
      openingCashCents: 0,
      effectsCents: 500,
      expectedCashCents: 500,
      actualCashCents: 500,
      ok: true,
    })
  })

  it('detects an owner cash discrepancy', () => {
    let state = createState({ companyCashCents: 10_000 })
    state = { ...state, cashLedger: createLedger({ openingCents: 10_000 }) }
    state = applyWithdraw(state, {
      storeId: 'store-1',
      amountCents: 300,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-w1',
    })
    state = { ...state, ownerCashCents: state.ownerCashCents - 50 }

    const result = reconcileOwnerCash(state)

    expect(result.verifiable).toBe(true)
    expect(result.differenceCents).toBe(-50)
    expect(result.ok).toBe(false)
  })

  it('reports legacy owner cash as unverifiable', () => {
    let state = createState({ companyCashCents: 10_000 })
    state = applyWithdraw(state, {
      storeId: 'store-1',
      amountCents: 300,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-w1',
    })

    const result = reconcileOwnerCash(state)

    expect(result.verifiable).toBe(false)
    expect(result.ok).toBe(false)
  })
})
