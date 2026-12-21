import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { computeReplenishment, expandRuleTargets } from './automationPolicy'
import type { AutomationRule, Product } from './types'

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

  it('considers pending stock when cond-pending unlocked', () => {
    const state = createTestSimulation({
      catalog: [stallCatalog[0]!],
      automationUnlocks: ['onec-core', 'cond-pending'],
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
    const withoutPending = computeReplenishment(
      state,
      'store-1',
      'p1',
      rule({ considerPending: false }),
    )
    expect(withoutPending.shouldOrder).toBe(true)

    const withPending = computeReplenishment(
      state,
      'store-1',
      'p1',
      rule({ considerPending: true }),
    )
    expect(withPending.shouldOrder).toBe(false)
  })

  it('daysCover uses daily demand when unlock present', () => {
    const state = createTestSimulation({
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
})
