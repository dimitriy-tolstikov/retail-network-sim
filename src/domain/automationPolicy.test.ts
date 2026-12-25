import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { computeReplenishment, expandRuleTargets } from './automationPolicy'
import { getDailyDemand, getDailyDemandForStore } from './demand'
import type { AutomationRule, Product, SimulationState } from './types'

const stallCatalog: Product[] = [
  { id: 'p1', name: 'A', costCents: 100, priceCents: 200 },
  { id: 'p2', name: 'B', costCents: 100, priceCents: 200 },
  { id: 'p3', name: 'C', costCents: 100, priceCents: 200 },
  { id: 'p4', name: 'D', costCents: 100, priceCents: 200 },
  { id: 'p5', name: 'E', costCents: 100, priceCents: 200 },
  { id: 'p6', name: 'F', costCents: 100, priceCents: 200 },
]

function rule(overrides: Partial<AutomationRule> = {}): AutomationRule {
  return {
    id: 'r1',
    productId: 'p1',
    minStock: 5,
    orderQty: 10,
    enabled: true,
    scope: 'single',
    orderMode: 'fixed',
    ...overrides,
  }
}

describe('expandRuleTargets', () => {
  it('returns one product for scope single', () => {
    const state = createTestSimulation({
      catalog: stallCatalog,
      automationUnlocks: ['onec-core', 'scope-stall-five'],
    })
    expect(expandRuleTargets(state, rule(), 'store-1')).toEqual(['p1'])
  })

  it('returns first five catalog SKUs for scope stallCatalog when unlocked', () => {
    const state = createTestSimulation({
      catalog: stallCatalog,
      automationUnlocks: ['onec-core', 'scope-stall-five'],
    })
    expect(expandRuleTargets(state, rule({ scope: 'stallCatalog' }), 'store-1')).toEqual([
      'p1',
      'p2',
      'p3',
      'p4',
      'p5',
    ])
  })

  it('honors exclude list when unlocked', () => {
    const state = createTestSimulation({
      catalog: stallCatalog,
      automationUnlocks: ['onec-core', 'scope-stall-five'],
    })
    const targets = expandRuleTargets(
      state,
      rule({ scope: 'stallCatalog', excludeProductIds: ['p2', 'p4'] }),
      'store-1',
    )
    expect(targets).toEqual(['p1', 'p3', 'p5'])
  })
})

describe('computeReplenishment', () => {
  it('uses fixed orderQty when stock below minStock', () => {
    const state = createTestSimulation({
      catalog: [stallCatalog[0]!],
      automationUnlocks: ['onec-core'],
      stores: [
        {
          id: 'store-1',
          name: 'S',
          stockLots: [{ productId: 'p1', quantity: 2 }],
        },
      ],
    })
    const result = computeReplenishment(state, 'store-1', 'p1', rule())
    expect(result).toMatchObject({ shouldOrder: true, quantity: 10 })
  })

  it('fillTo orders up to targetStock', () => {
    const state = createTestSimulation({
      catalog: [stallCatalog[0]!],
      automationUnlocks: ['onec-core', 'act-fill-to'],
      stores: [
        {
          id: 'store-1',
          name: 'S',
          stockLots: [{ productId: 'p1', quantity: 7 }],
        },
      ],
    })
    const result = computeReplenishment(
      state,
      'store-1',
      'p1',
      rule({ orderMode: 'fillTo', targetStock: 15, minStock: 0, orderQty: 0 }),
    )
    expect(result).toMatchObject({ shouldOrder: true, quantity: 8 })
  })

  it('considers pending stock by default to avoid double-ordering', () => {
    const state = createTestSimulation({
      catalog: [stallCatalog[0]!],
      automationUnlocks: ['onec-core'],
      stores: [
        {
          id: 'store-1',
          name: 'S',
          stockLots: [{ productId: 'p1', quantity: 2 }],
        },
      ],
      pendingOrders: [
        {
          id: 'po-1',
          storeId: 'store-1',
          productId: 'p1',
          quantity: 5,
          unitCostCents: 100,
          totalCostCents: 500,
          placedOnDay: 1,
          arriveOnDay: 2,
        },
      ],
    })
    // Default: pending is counted (2 in stock + 5 pending = 7, minStock 8 => order 10).
    const byDefault = computeReplenishment(state, 'store-1', 'p1', rule({ minStock: 8 }))
    // effective stock 7 < minStock 8 => still orders
    expect(byDefault.shouldOrder).toBe(true)
    expect(byDefault.quantity).toBe(10)

    // If pending makes it enough, no double order.
    const enoughPending = createTestSimulation({
      ...state,
      pendingOrders: [{ ...state.pendingOrders[0]!, quantity: 10 }],
    })
    const noDouble = computeReplenishment(enoughPending, 'store-1', 'p1', rule({}))
    expect(noDouble.shouldOrder).toBe(false)

    // Explicit opt-out keeps the old behavior.
    const withoutPending = computeReplenishment(
      state,
      'store-1',
      'p1',
      rule({ considerPending: false }),
    )
    expect(withoutPending.shouldOrder).toBe(true)
  })

  it('daysCover uses daily demand when unlock present', () => {
    const state = createTestSimulation({
      stage: 'shop',
      catalog: [stallCatalog[0]!],
      automationUnlocks: ['onec-core', 'cond-days-cover'],
      adaptation: {
        baselineDemand: { p1: 10 },
        demandMultipliers: { p1: 1 },
        marketPriceCents: { p1: stallCatalog[0]!.priceCents },
      },
      stores: [
        {
          id: 'store-1',
          name: 'S',
          stockLots: [{ productId: 'p1', quantity: 15 }],
        },
      ],
    })
    const low = computeReplenishment(
      state,
      'store-1',
      'p1',
      rule({
        orderMode: 'daysCover',
        coverDays: 3,
        minStock: 0,
        orderQty: 0,
      }),
    )
    // demand 10, target 30, have 15 → order 15
    expect(low).toMatchObject({ shouldOrder: true, quantity: 15 })

    const ok = computeReplenishment(
      state,
      'store-1',
      'p1',
      rule({
        orderMode: 'daysCover',
        coverDays: 1,
        minStock: 0,
        orderQty: 0,
      }),
    )
    expect(ok.shouldOrder).toBe(false)
  })

  it('uses store-local demand for daysCover thresholds', () => {
    const base = createTestSimulation({
      stage: 'shop',
      catalog: [stallCatalog[0]!],
      automationUnlocks: ['onec-core', 'cond-days-cover'],
      adaptation: {
        baselineDemand: { p1: 10 },
        demandMultipliers: { p1: 1 },
        marketPriceCents: { p1: stallCatalog[0]!.priceCents },
      },
      stores: [{ id: 'store-1', name: 'S', stockLots: [] }],
    })
    const rival = base.cityMap!.competitors[0]!
    const state: SimulationState = {
      ...base,
      stores: base.stores.map((store) => ({ ...store, position: { ...rival.position } })),
    }
    const local = getDailyDemandForStore(state, 'store-1', 'p1')
    const global = getDailyDemand(state, 'p1')
    expect(local).not.toBe(global)

    const result = computeReplenishment(
      state,
      'store-1',
      'p1',
      rule({ orderMode: 'daysCover', coverDays: 2, minStock: 0, orderQty: 0 }),
    )

    expect(result.targetStock).toBe(Math.ceil(2 * local))
  })

  it('uses store-local demand for demandFactor thresholds', () => {
    const base = createTestSimulation({
      stage: 'shop',
      catalog: [stallCatalog[0]!],
      automationUnlocks: ['onec-core', 'demand-analytics'],
      adaptation: {
        baselineDemand: { p1: 10 },
        demandMultipliers: { p1: 1 },
        marketPriceCents: { p1: stallCatalog[0]!.priceCents },
      },
      stores: [{ id: 'store-1', name: 'S', stockLots: [] }],
    })
    const rival = base.cityMap!.competitors[0]!
    const state: SimulationState = {
      ...base,
      stores: base.stores.map((store) => ({ ...store, position: { ...rival.position } })),
    }
    const local = getDailyDemandForStore(state, 'store-1', 'p1')

    const result = computeReplenishment(
      state,
      'store-1',
      'p1',
      rule({ orderMode: 'demandFactor', demandFactor: 3, minStock: 0, orderQty: 0 }),
    )

    expect(result.targetStock).toBe(3 * local)
  })
})

describe('computeReplenishment statsAvg', () => {
  function statsState(overrides: Partial<SimulationState> = {}): SimulationState {
    return createTestSimulation({
      stage: 'shop',
      catalog: [stallCatalog[0]!],
      automationUnlocks: ['onec-core', 'cond-days-cover', 'demand-analytics'],
      adaptation: {
        baselineDemand: { p1: 10 },
        demandMultipliers: { p1: 1 },
        marketPriceCents: { p1: stallCatalog[0]!.priceCents },
      },
      stores: [{ id: 'store-1', name: 'S', stockLots: [{ productId: 'p1', quantity: 15 }] }],
      ...overrides,
    })
  }

  const statsRule = rule({ orderMode: 'statsAvg', coverDays: 2, minStock: 0, orderQty: 0 })

  it('falls back to daily demand when there is no sales history', () => {
    const result = computeReplenishment(statsState(), 'store-1', 'p1', statsRule)

    // demand 10 × 2 days = 20, stock 15 → order 5
    expect(result).toMatchObject({ shouldOrder: true, quantity: 5 })
  })

  it('falls back when the sales history is too short to trust', () => {
    const state = statsState({ salesRolling: { p1: [100] } })

    const result = computeReplenishment(state, 'store-1', 'p1', statsRule)

    expect(result).toMatchObject({ shouldOrder: true, quantity: 5 })
  })

  it('falls back when the whole window sold nothing', () => {
    const state = statsState({ salesRolling: { p1: [0, 0, 0] } })

    const result = computeReplenishment(state, 'store-1', 'p1', statsRule)

    expect(result).toMatchObject({ shouldOrder: true, quantity: 5 })
  })

  it('uses average daily sales once enough history exists', () => {
    const state = statsState({
      salesRolling: { p1: [10, 20, 30] },
      stores: [{ id: 'store-1', name: 'S', stockLots: [] }],
    })

    const result = computeReplenishment(state, 'store-1', 'p1', statsRule)

    // average 20 × 2 days = 40
    expect(result).toMatchObject({ shouldOrder: true, quantity: 40 })
  })
})

describe('ABC ranking', () => {
  function abcState(): SimulationState {
    const baselineDemand: Record<string, number> = {}
    const demandMultipliers: Record<string, number> = {}
    const marketPriceCents: Record<string, number> = {}
    for (const product of stallCatalog) {
      baselineDemand[product.id] = 10
      demandMultipliers[product.id] = 1
      marketPriceCents[product.id] = product.priceCents
    }

    return createTestSimulation({
      stage: 'shop',
      catalog: stallCatalog,
      automationUnlocks: ['onec-core', 'tier-abc', 'cond-days-cover'],
      salesRolling: { p1: [100], p2: [50], p3: [10], p4: [0], p5: [0], p6: [0] },
      adaptation: { baselineDemand, demandMultipliers, marketPriceCents },
      stores: [{ id: 'store-1', name: 'S', stockLots: [{ productId: 'p2', quantity: 15 }] }],
    })
  }

  const abcRule = rule({
    scope: 'abc',
    abc: { topA: 1, aCoverDays: 5, bCoverDays: 2, cCoverDays: 1 },
    orderMode: 'daysCover',
    coverDays: 0,
    minStock: 0,
    orderQty: 0,
  })

  it('includes A and B products in the expanded targets', () => {
    expect(expandRuleTargets(abcState(), abcRule, 'store-1')).toEqual(['p1', 'p2'])
  })

  it('applies bCoverDays to a middle-ranked product and cCoverDays to the rest', () => {
    const state = abcState()

    const middle = computeReplenishment(state, 'store-1', 'p2', abcRule)
    // rank B: demand 10 × 2 days = 20, stock 15 → order 5
    expect(middle).toMatchObject({ shouldOrder: true, quantity: 5 })

    const tail = computeReplenishment(state, 'store-1', 'p3', abcRule)
    // rank C: demand 10 × 1 day = 10, stock 0 → order 10
    expect(tail).toMatchObject({ shouldOrder: true, quantity: 10 })
  })
})
