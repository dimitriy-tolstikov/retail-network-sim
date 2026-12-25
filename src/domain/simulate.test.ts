import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { DEFAULT_ADAPTATION_ECONOMY } from './adaptationConfig'
import { getStoreStockQuantity } from './automation'
import { getDailyDemandForStore } from './demand'
import { DAILY_RENT_CENTS, DAILY_WAREHOUSE_STORAGE_CENTS } from './economy'
import { MAX_OPERATIONS } from './operationHistory'
import { clearSimulationNotice, simulateDays } from './simulate'
import { type AutomationRule, type SimulationState } from './types'

const milk = {
  id: 'prod-milk',
  name: 'Молоко',
  costCents: 7_000,
  priceCents: 10_000,
}

function makeState(overrides: Partial<SimulationState> = {}): SimulationState {
  return createTestSimulation({
    catalog: [milk],
    adaptation: {
      baselineDemand: { [milk.id]: 5 },
      demandMultipliers: { [milk.id]: 1 },
      economy: { ...DEFAULT_ADAPTATION_ECONOMY, dailyInflationRate: 0 },
    },
    companyCashCents: 10_000_000,
    stores: [
      {
        id: 'store-1',
        name: 'Ларёк №1',
        stockLots: [{ productId: milk.id, quantity: 20 }],
      },
    ],
    ...overrides,
  })
}

describe('simulateDays', () => {
  it('sells daily demand, charges rent, increments day, adapts after each day', () => {
    let n = 0
    const start = makeState({ day: 1 })
    const next = simulateDays(start, {
      days: 2,
      idFactory: () => `id-${++n}`,
      nowIso: '2026-01-01T00:00:00.000Z',
    })

    const sales = next.operations.filter((op) => op.type === 'sale')
    const sold = sales.reduce((sum, op) => sum + op.quantity, 0)
    const revenue = sales.reduce((sum, op) => sum + op.totalRevenueCents, 0)

    expect(getStoreStockQuantity(next.stores[0]!, milk.id)).toBe(20 - sold)
    expect(next.companyCashCents).toBe(
      10_000_000 + revenue - DAILY_RENT_CENTS.stall * 2 - DAILY_WAREHOUSE_STORAGE_CENTS.stall * 2,
    )
    expect(next.day).toBe(3)
    expect(sales).toHaveLength(2)
    expect(next.operations.filter((op) => op.type === 'rent')).toHaveLength(2)
    expect(next.operations.filter((op) => op.type === 'storage')).toHaveLength(2)

    // Two fully served days carry no new information: adaptation stays neutral.
    expect(next.adaptation.demandMultipliers[milk.id]).toBe(1)
  })

  it('records a zero for every catalog SKU on days without sales', () => {
    let n = 0
    const start = makeState({
      // High baseline: demand exceeds the small stock, so the stock is gone
      // after day 1 and day 2 has nothing to sell.
      adaptation: {
        baselineDemand: { [milk.id]: 100 },
        demandMultipliers: { [milk.id]: 1 },
        economy: { ...DEFAULT_ADAPTATION_ECONOMY, dailyInflationRate: 0 },
      },
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          stockLots: [{ productId: milk.id, quantity: 2 }],
        },
      ],
    })

    const next = simulateDays(start, { days: 2, idFactory: () => `id-${++n}` })

    // Day 1 sells the 2 remaining units, day 2 has no stock left.
    expect(next.salesRolling[milk.id]).toEqual([2, 0])
  })

  it('sums sales from all stores into one rolling entry per SKU', () => {
    let n = 0
    const start = makeState({
      adaptation: {
        baselineDemand: { [milk.id]: 100 },
        demandMultipliers: { [milk.id]: 1 },
        economy: { ...DEFAULT_ADAPTATION_ECONOMY, dailyInflationRate: 0 },
      },
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          stockLots: [{ productId: milk.id, quantity: 2 }],
        },
        {
          id: 'store-2',
          name: 'Ларёк №2',
          stockLots: [{ productId: milk.id, quantity: 3 }],
        },
      ],
    })

    const next = simulateDays(start, { days: 1, idFactory: () => `id-${++n}` })

    // One entry per SKU (2 + 3), not one entry per store.
    expect(next.salesRolling[milk.id]).toEqual([5])
  })

  it('does not drive multipliers to the clamps under constant price factors', () => {
    const run = (marketPriceCents: number) => {
      let n = 0
      const start = makeState({
        adaptation: {
          baselineDemand: { [milk.id]: 20 },
          demandMultipliers: { [milk.id]: 1 },
          marketPriceCents: { [milk.id]: marketPriceCents },
          economy: { ...DEFAULT_ADAPTATION_ECONOMY, dailyInflationRate: 0 },
        },
        companyCashCents: 100_000_000,
        stores: [
          {
            id: 'store-1',
            name: 'Ларёк №1',
            stockLots: [{ productId: milk.id, quantity: 10_000 }],
          },
        ],
      })
      const after30 = simulateDays(start, { days: 30, idFactory: () => `id-${++n}` })
      const after60 = simulateDays(after30, { days: 30, idFactory: () => `id-${++n}` })
      return {
        after30: after30.adaptation.demandMultipliers[milk.id]!,
        after60: after60.adaptation.demandMultipliers[milk.id]!,
      }
    }

    // Market price below our tag → priceFactor < 1; above → priceFactor > 1.
    for (const marketPriceCents of [8_000, 12_000]) {
      const { after30, after60 } = run(marketPriceCents)
      expect(after30).toBeGreaterThan(0.5)
      expect(after30).toBeLessThan(2)
      expect(after60).toBeCloseTo(after30)
    }
  })

  it('updates adaptation per day: a 30-day batch equals 30 one-day runs', () => {
    // A pending order arrives every day, so each day starts with stock and
    // ends in a stock-out, which keeps moving the multiplier.
    const pendingOrders = Array.from({ length: 29 }, (_, index) => ({
      id: `pending-${index}`,
      storeId: 'store-1',
      productId: milk.id,
      quantity: 1,
      unitCostCents: milk.costCents,
      totalCostCents: milk.costCents,
      placedOnDay: 0,
      arriveOnDay: index + 2,
    }))
    const start = makeState({
      adaptation: {
        // High enough that one unit of stock is always sold out.
        baselineDemand: { [milk.id]: 20 },
        demandMultipliers: { [milk.id]: 1 },
        economy: { ...DEFAULT_ADAPTATION_ECONOMY, dailyInflationRate: 0 },
      },
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          stockLots: [{ productId: milk.id, quantity: 1 }],
        },
      ],
      pendingOrders,
    })
    let n = 0
    const idFactory = () => `id-${++n}`

    const batch = simulateDays(start, { days: 30, idFactory })
    let sequential = start
    for (let day = 0; day < 30; day += 1) {
      sequential = simulateDays(sequential, { days: 1, idFactory })
    }

    expect(sequential.adaptation.demandMultipliers).toEqual(batch.adaptation.demandMultipliers)
    expect(batch.adaptation.demandMultipliers[milk.id]!).toBeGreaterThan(1)
  })

  it('adapts per day so 1-day and 30-day runs at the same daily demand give the same multiplier', () => {
    // Shop stage without a map position (no location factor), no competitors
    // (market price stays equal to our tag), no inflation: demand === baseline.
    const base = makeState()
    const start = makeState({
      stage: 'shop',
      companyCashCents: 100_000_000,
      cityMap: { ...base.cityMap!, competitors: [] },
      stores: [
        {
          id: 'store-1',
          name: 'Магазин №1',
          stockLots: [{ productId: milk.id, quantity: 10_000 }],
        },
      ],
    })
    let n = 0
    const oneDay = simulateDays(start, { days: 1, idFactory: () => `id-${++n}` })
    const thirtyDays = simulateDays(start, { days: 30, idFactory: () => `id-${++n}` })

    expect(oneDay.adaptation.demandMultipliers[milk.id]).toBe(1)
    expect(thirtyDays.adaptation.demandMultipliers[milk.id]).toBeCloseTo(
      oneDay.adaptation.demandMultipliers[milk.id]!,
    )
  })

  it('sells partial quantity when stock < demand; next day starts at zero', () => {
    let n = 0
    const start = makeState({
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          stockLots: [{ productId: milk.id, quantity: 3 }],
        },
      ],
    })
    const next = simulateDays(start, { days: 2, idFactory: () => `id-${++n}` })

    const demandPerDay = getDailyDemandForStore(start, 'store-1', milk.id)
    expect(getStoreStockQuantity(next.stores[0]!, milk.id)).toBe(Math.max(0, 3 - demandPerDay * 2))
  })

  it('delivers pending orders at the start of the arrival day', () => {
    let n = 0
    const start = makeState({
      day: 1,
      pendingOrders: [
        {
          id: 'pending-1',
          storeId: 'store-1',
          productId: milk.id,
          quantity: 10,
          unitCostCents: 7_000,
          totalCostCents: 70_000,
          placedOnDay: 0,
          arriveOnDay: 1,
        },
      ],
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          stockLots: [],
        },
      ],
    })
    const next = simulateDays(start, { days: 1, idFactory: () => `id-${++n}` })

    const demandPerDay = getDailyDemandForStore(start, 'store-1', milk.id)
    expect(getStoreStockQuantity(next.stores[0]!, milk.id)).toBe(10 - demandPerDay)
    expect(next.operations.some((op) => op.type === 'supply')).toBe(true)
    expect(next.pendingOrders).toEqual([])
  })

  it('automation places delayed orders that arrive the next simulated day', () => {
    const rule: AutomationRule = {
      id: 'rule-1',
      productId: milk.id,
      minStock: 50,
      orderQty: 10,
      enabled: true,
      scope: 'single',
      orderMode: 'fixed',
    }
    let n = 0
    const start = makeState({
      automationUnlocks: ['onec-core'],
      automationRules: [rule],
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          stockLots: [{ productId: milk.id, quantity: 6 }],
        },
      ],
    })
    const demandPerDay = getDailyDemandForStore(start, 'store-1', milk.id)
    const afterOneDay = simulateDays(start, { days: 1, idFactory: () => `id-${++n}` })

    expect(getStoreStockQuantity(afterOneDay.stores[0]!, milk.id)).toBe(6 - demandPerDay)
    expect(afterOneDay.pendingOrders).toHaveLength(1)
    expect(afterOneDay.operations.some((op) => op.type === 'order')).toBe(true)
    expect(afterOneDay.operations.some((op) => op.type === 'automation')).toBe(true)

    const afterTwoDays = simulateDays(afterOneDay, {
      days: 1,
      idFactory: () => `id-${++n}`,
    })

    // day 2: deliver 10 → stock 11, sell 5 → 6 (may auto-order again)
    expect(getStoreStockQuantity(afterTwoDays.stores[0]!, milk.id)).toBeGreaterThanOrEqual(6)
    expect(afterTwoDays.operations.some((op) => op.type === 'supply')).toBe(true)
  })

  it('writes off perishable stock when shelf life ends', () => {
    const perishableMilk = { ...milk, shelfLifeDays: 2 }
    let n = 0
    const start = makeState({
      catalog: [perishableMilk],
      day: 1,
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          stockLots: [{ productId: perishableMilk.id, quantity: 10, expiresOnDay: 2 }],
        },
      ],
    })
    const next = simulateDays(start, { days: 2, idFactory: () => `id-${++n}` })
    expect(getStoreStockQuantity(next.stores[0]!, perishableMilk.id)).toBe(0)
    expect(next.operations.some((op) => op.type === 'writeoff')).toBe(true)
  })

  it('rejects non-positive day counts', () => {
    expect(() => simulateDays(makeState(), { days: 0, idFactory: () => 'id' })).toThrow(/дней/i)
  })

  it('continues past a day rent cannot be paid: shortfall becomes debt, days keep advancing', () => {
    const dailyExpense = DAILY_RENT_CENTS.stall + DAILY_WAREHOUSE_STORAGE_CENTS.stall
    let n = 0
    const start = makeState({
      day: 1,
      companyCashCents: dailyExpense,
      stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
    })

    const next = simulateDays(start, {
      days: 5,
      idFactory: () => `id-${++n}`,
      nowIso: '2026-01-01T00:00:00.000Z',
    })

    expect(next.day).toBe(6)
    expect(next.companyCashCents).toBe(0)
    expect(next.debtCents ?? 0).toBeGreaterThan(0)
    expect(next.operations.filter((op) => op.type === 'rent')).toHaveLength(5)
    expect(next.dailyRevenueHistory).toHaveLength(5)
    expect(next.lastRunNotice).toMatchObject({ code: 'INSUFFICIENT_CASH' })
    expect(next.lastRunNotice?.message).toMatch(/долг|аренд/i)
  })

  it('collectors seize an asset after a week of overdue debt and apply it to the debt', () => {
    let n = 0
    const start = makeState({
      day: 1,
      companyCashCents: 0,
      debtCents: 10_000_000,
      debtOverdueDays: 6,
      cashRegisters: 2,
      stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
    })

    const next = simulateDays(start, {
      days: 1,
      idFactory: () => `id-${++n}`,
      nowIso: '2026-01-01T00:00:00.000Z',
    })

    expect(next.day).toBe(2)
    expect(next.cashRegisters).toBe(1)
    expect(next.debtCents ?? 0).toBeLessThan(10_000_000)
    expect(next.debtOverdueDays ?? 0).toBe(0)
  })

  it('clears the previous run notice on the next successful run', () => {
    let n = 0
    const start = makeState({
      lastRunNotice: {
        day: 7,
        code: 'INSUFFICIENT_CASH',
        message: 'Аренда не оплачена',
      },
    })

    const next = simulateDays(start, { days: 1, idFactory: () => `id-${++n}` })

    expect(next.lastRunNotice).toBeNull()
  })

  it('clearSimulationNotice drops the notice without touching the rest of the state', () => {
    const state = makeState({
      lastRunNotice: {
        day: 3,
        code: 'INSUFFICIENT_CASH',
        message: 'Аренда не оплачена',
      },
    })

    const cleared = clearSimulationNotice(state)

    expect(cleared.lastRunNotice).toBeNull()
    expect(cleared.day).toBe(state.day)
    expect(cleared.companyCashCents).toBe(state.companyCashCents)
  })

  it('caps operations history after many simulated days', () => {
    let n = 0
    const filler = Array.from({ length: MAX_OPERATIONS - 20 }, (_, index) => ({
      id: `filler-${index}`,
      type: 'rent' as const,
      storeId: 'store-1',
      createdAt: `2026-01-01T00:00:${String(index % 60).padStart(2, '0')}.000Z`,
      amountCents: 100,
      description: 'fill',
    }))

    const start = makeState({
      operations: filler,
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          stockLots: [{ productId: milk.id, quantity: 500 }],
        },
      ],
    })

    const next = simulateDays(start, {
      days: 60,
      idFactory: () => `id-${++n}`,
    })

    expect(next.operations.length).toBeLessThanOrEqual(MAX_OPERATIONS)
    expect(next.operations.some((op) => op.type === 'sale')).toBe(true)
  })
})
