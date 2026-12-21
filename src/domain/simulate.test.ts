import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { DEFAULT_ADAPTATION_ECONOMY } from './adaptationConfig'
import { getStoreStockQuantity } from './automation'
import { getDailyDemandForStore } from './demand'
import { DAILY_RENT_CENTS, DAILY_WAREHOUSE_STORAGE_CENTS } from './economy'
import { MAX_OPERATIONS } from './operationHistory'
import { simulateDays } from './simulate'
import type { AutomationRule, SimulationState } from './types'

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
  it('sells daily demand, charges rent, increments day, adapts once at end', () => {
    let n = 0
    const start = makeState({ day: 1 })
    const next = simulateDays(start, {
      days: 2,
      idFactory: () => `id-${++n}`,
      nowIso: '2026-01-01T00:00:00.000Z',
    })

    const demandPerDay = getDailyDemandForStore(start, 'store-1', milk.id)
    const sold = demandPerDay * 2
    expect(getStoreStockQuantity(next.stores[0]!, milk.id)).toBe(20 - sold)
    expect(next.companyCashCents).toBe(
      10_000_000 +
        sold * 10_000 -
        DAILY_RENT_CENTS.stall * 2 -
        DAILY_WAREHOUSE_STORAGE_CENTS.stall * 2,
    )
    expect(next.day).toBe(3)
    expect(next.operations.filter((op) => op.type === 'sale')).toHaveLength(2)
    expect(next.operations.filter((op) => op.type === 'rent')).toHaveLength(2)
    expect(next.operations.filter((op) => op.type === 'storage')).toHaveLength(2)

    const baseline = start.adaptation.baselineDemand[milk.id]!
    const sensitivity = start.adaptation.economy!.demandSensitivity
    const newWeight = Math.min(0.95, Math.max(0.05, 0.3 * sensitivity))
    const expectedMultiplier = Math.min(
      2,
      Math.max(0.5, (1 - newWeight) * 1 + newWeight * (sold / baseline)),
    )
    expect(next.adaptation.demandMultipliers[milk.id]).toBeCloseTo(expectedMultiplier)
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
