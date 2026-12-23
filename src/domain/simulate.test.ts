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

    // Adaptation runs after every day with that day's sales (one store here).
    const baseline = start.adaptation.baselineDemand[milk.id]!
    const sensitivity = start.adaptation.economy!.demandSensitivity
    const newWeight = Math.min(0.95, Math.max(0.05, 0.3 * sensitivity))
    let expectedMultiplier = 1
    for (const sale of sales) {
      expectedMultiplier = Math.min(
        2,
        Math.max(
          0.5,
          (1 - newWeight) * expectedMultiplier + newWeight * (sale.quantity / baseline),
        ),
      )
    }
    expect(next.adaptation.demandMultipliers[milk.id]).toBeCloseTo(expectedMultiplier)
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

  it('stops on the day rent cannot be paid, keeps completed days and records a notice', () => {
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

    // Day 1 was fully paid and kept; the run stopped at the start of day 2.
    expect(next.day).toBe(2)
    expect(next.companyCashCents).toBe(0)
    expect(next.operations.filter((op) => op.type === 'rent')).toHaveLength(1)
    expect(next.operations.filter((op) => op.type === 'storage')).toHaveLength(1)
    // Day 2 was rolled back completely: its revenue snapshot is not kept.
    expect(next.dailyRevenueHistory).toHaveLength(1)
    expect(next.dailyRevenueHistory?.[0]?.day).toBe(1)
    expect(next.lastRunNotice).toMatchObject({ day: 2, code: 'INSUFFICIENT_CASH' })
    expect(next.lastRunNotice?.message).toMatch(/аренд/i)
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
