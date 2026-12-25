import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import {
  getStoreStockQuantity,
  removeAutomationRule,
  runAutomation,
  setAutomationRule,
} from './automation'
import type { AutomationRule, SimulationState } from './types'

const milk = {
  id: 'prod-milk',
  name: 'Молоко',
  costCents: 7_000,
  priceCents: 10_000,
}

function baseState(overrides: Partial<SimulationState> = {}): SimulationState {
  return createTestSimulation({
    catalog: [milk],
    adaptation: {
      baselineDemand: { [milk.id]: 5 },
      demandMultipliers: { [milk.id]: 1 },
    },
    companyCashCents: 10_000_000,
    automationUnlocks: ['onec-core'],
    stores: [
      {
        id: 'store-1',
        name: 'Ларёк №1',
        stockLots: [{ productId: milk.id, quantity: 2 }],
      },
    ],
    ...overrides,
  })
}

describe('setAutomationRule', () => {
  it('inserts a new rule by id', () => {
    const rule: AutomationRule = {
      id: 'rule-1',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
      scope: 'single',
      orderMode: 'fixed',
    }

    const next = setAutomationRule(baseState(), rule)

    expect(next.automationRules).toEqual([rule])
  })

  it('updates an existing rule with the same id', () => {
    const existing: AutomationRule = {
      id: 'rule-1',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: false,
      scope: 'single',
      orderMode: 'fixed',
    }
    const updated: AutomationRule = {
      ...existing,
      minStock: 3,
      orderQty: 20,
      enabled: true,
    }

    const next = setAutomationRule(baseState({ automationRules: [existing] }), updated)

    expect(next.automationRules).toHaveLength(1)
    expect(next.automationRules[0]).toEqual(updated)
  })
})

describe('removeAutomationRule', () => {
  it('removes a rule by id and leaves others', () => {
    const ruleA: AutomationRule = {
      id: 'rule-a',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
    }
    const ruleB: AutomationRule = {
      id: 'rule-b',
      productId: milk.id,
      minStock: 3,
      orderQty: 20,
      enabled: false,
    }

    const next = removeAutomationRule(baseState({ automationRules: [ruleA, ruleB] }), 'rule-a')

    expect(next.automationRules).toEqual([ruleB])
  })

  it('is a no-op when the id is missing', () => {
    const rule: AutomationRule = {
      id: 'rule-a',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
    }

    const next = removeAutomationRule(baseState({ automationRules: [rule] }), 'missing')

    expect(next.automationRules).toEqual([rule])
  })
})

describe('getStoreStockQuantity', () => {
  it('returns stock quantity or 0 when missing', () => {
    const state = baseState()
    expect(getStoreStockQuantity(state.stores[0]!, milk.id)).toBe(2)
    expect(getStoreStockQuantity(state.stores[0]!, 'missing')).toBe(0)
  })
})

describe('runAutomation', () => {
  it('places a delayed order when stock is below minStock', () => {
    const rule: AutomationRule = {
      id: 'rule-1',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
      scope: 'single',
      orderMode: 'fixed',
    }
    let n = 0
    const next = runAutomation(baseState({ automationRules: [rule] }), {
      at: '2026-01-02T12:00:00.000Z',
      idFactory: () => `id-${++n}`,
    })

    // stock unchanged until delivery; cash charged; pending order queued
    expect(getStoreStockQuantity(next.stores[0]!, milk.id)).toBe(2)
    expect(next.companyCashCents).toBe(10_000_000 - 70_000)
    expect(next.pendingOrders).toHaveLength(1)
    expect(next.pendingOrders[0]).toMatchObject({
      productId: milk.id,
      quantity: 10,
      arriveOnDay: next.day + 1,
    })

    const order = next.operations.find((op) => op.type === 'order')
    const auto = next.operations.find((op) => op.type === 'automation')
    expect(order).toMatchObject({
      type: 'order',
      productId: milk.id,
      quantity: 10,
      storeId: 'store-1',
    })
    expect(auto).toMatchObject({
      type: 'automation',
      ruleId: 'rule-1',
      storeId: 'store-1',
      relatedOperationId: order?.id,
    })
  })

  it('uses catalog product name in automation log, not internal id', () => {
    const rule: AutomationRule = {
      id: 'rule-1',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
      scope: 'single',
      orderMode: 'fixed',
    }
    const next = runAutomation(
      baseState({
        automationRules: [rule],
        automationUnlocks: ['onec-core'],
      }),
      {
        at: '2026-01-02T12:00:00.000Z',
        idFactory: () => 'id-1',
      },
    )

    const auto = next.operations.find((op) => op.type === 'automation')
    expect(auto?.description).toContain('Молоко')
    expect(auto?.description).not.toContain(milk.id)
  })

  it('onlyRuleIds limits which enabled rules run', () => {
    const ruleA: AutomationRule = {
      id: 'rule-a',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
      scope: 'single',
      orderMode: 'fixed',
    }
    const ruleB: AutomationRule = {
      id: 'rule-b',
      productId: milk.id,
      minStock: 5,
      orderQty: 20,
      enabled: true,
      scope: 'single',
      orderMode: 'fixed',
    }

    const next = runAutomation(baseState({ automationRules: [ruleA, ruleB] }), {
      at: '2026-01-02T12:00:00.000Z',
      idFactory: () => 'id',
      onlyRuleIds: ['rule-b'],
    })

    expect(next.pendingOrders).toHaveLength(1)
    expect(next.pendingOrders[0]?.quantity).toBe(20)
    expect(next.operations.filter((op) => op.type === 'automation')).toHaveLength(1)
    expect(next.operations.find((op) => op.type === 'automation')).toMatchObject({
      ruleId: 'rule-b',
    })
  })

  it('skips disabled rules and skips when stock is already sufficient', () => {
    const disabled: AutomationRule = {
      id: 'rule-off',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: false,
      scope: 'single',
      orderMode: 'fixed',
    }
    const sufficient: AutomationRule = {
      id: 'rule-ok',
      productId: milk.id,
      minStock: 2,
      orderQty: 10,
      enabled: true,
      scope: 'single',
      orderMode: 'fixed',
    }

    const next = runAutomation(
      baseState({
        automationRules: [disabled, sufficient],
        stores: [
          {
            id: 'store-1',
            name: 'Ларёк №1',
            stockLots: [{ productId: milk.id, quantity: 5 }],
          },
        ],
      }),
      { at: '2026-01-02T12:00:00.000Z', idFactory: () => 'id-1' },
    )

    expect(next.operations).toHaveLength(0)
    expect(next.pendingOrders).toHaveLength(0)
  })

  it('logs a visible automation entry when the order cannot be afforded', () => {
    const rule: AutomationRule = {
      id: 'rule-1',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
      scope: 'single',
      orderMode: 'fixed',
    }

    const next = runAutomation(
      baseState({
        automationRules: [rule],
        companyCashCents: 100,
        stores: [
          {
            id: 'store-1',
            name: 'Ларёк №1',
            stockLots: [{ productId: milk.id, quantity: 0 }],
          },
        ],
      }),
      { at: '2026-01-02T12:00:00.000Z', idFactory: () => 'id-1' },
    )

    expect(next.pendingOrders).toHaveLength(0)
    expect(next.operations.filter((op) => op.type === 'order')).toHaveLength(0)
    expect(next.companyCashCents).toBe(100)

    const automation = next.operations.find((op) => op.type === 'automation')
    expect(automation).toBeDefined()
    expect(automation?.description).toMatch(/Автозаказ не выполнен/i)
    expect(automation?.description).toMatch(/недостаточно средств/i)
    expect(automation?.description).toContain('Молоко')
    expect(automation).toMatchObject({
      type: 'automation',
      ruleId: 'rule-1',
      storeId: 'store-1',
    })
  })

  it('runs enabled rules for each store independently', () => {
    const rule: AutomationRule = {
      id: 'rule-1',
      productId: milk.id,
      minStock: 5,
      orderQty: 5,
      enabled: true,
    }
    let n = 0
    const next = runAutomation(
      baseState({
        automationRules: [rule],
        stores: [
          {
            id: 'store-1',
            name: 'A',
            stockLots: [{ productId: milk.id, quantity: 1 }],
          },
          {
            id: 'store-2',
            name: 'B',
            stockLots: [{ productId: milk.id, quantity: 10 }],
          },
        ],
      }),
      { at: '2026-01-02T12:00:00.000Z', idFactory: () => `id-${++n}` },
    )

    expect(next.pendingOrders).toHaveLength(1)
    expect(next.pendingOrders[0]?.storeId).toBe('store-1')
    expect(next.operations.filter((op) => op.type === 'order')).toHaveLength(1)
    expect(next.operations.filter((op) => op.type === 'automation')).toHaveLength(1)
  })

  it('is a no-op without onec-core unlock', () => {
    const rule: AutomationRule = {
      id: 'rule-1',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
      scope: 'single',
      orderMode: 'fixed',
    }
    const next = runAutomation(
      baseState({
        automationRules: [rule],
        automationUnlocks: [],
        stores: [
          {
            id: 'store-1',
            name: 'Ларёк №1',
            stockLots: [{ productId: milk.id, quantity: 0 }],
          },
        ],
      }),
      { at: '2026-01-02T12:00:00.000Z', idFactory: () => 'id-1' },
    )

    expect(next.pendingOrders).toHaveLength(0)
    expect(next.operations).toHaveLength(0)
  })

  it('scope-stall-five places orders for low-stock SKUs across the stall catalog', () => {
    const catalog = [
      milk,
      { id: 'prod-bread', name: 'Хлеб', costCents: 3_000, priceCents: 5_000 },
      { id: 'prod-eggs', name: 'Яйца', costCents: 8_000, priceCents: 12_000 },
      { id: 'prod-water', name: 'Вода', costCents: 2_000, priceCents: 4_000 },
      { id: 'prod-cheese', name: 'Сыр', costCents: 25_000, priceCents: 35_000 },
    ]
    const rule: AutomationRule = {
      id: 'rule-pack',
      productId: milk.id,
      minStock: 5,
      orderQty: 3,
      enabled: true,
      scope: 'stallCatalog',
      orderMode: 'fixed',
    }
    let n = 0
    const next = runAutomation(
      baseState({
        catalog,
        automationUnlocks: ['onec-core', 'scope-stall-five'],
        automationRules: [rule],
        stores: [
          {
            id: 'store-1',
            name: 'Ларёк №1',
            stockLots: catalog.map((p) => ({ productId: p.id, quantity: 1 })),
          },
        ],
      }),
      { at: '2026-01-02T12:00:00.000Z', idFactory: () => `id-${++n}` },
    )

    expect(next.pendingOrders).toHaveLength(5)
  })
})

describe('daily automation budget', () => {
  const at = '2026-01-02T12:00:00.000Z'

  function budgetState(overrides: Partial<SimulationState> = {}): SimulationState {
    const rule: AutomationRule = {
      id: 'rule-1',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
      dailyBudgetCents: 100_000,
      // Opt out so this test exercises budget mechanics, not pending-order dedupe.
      considerPending: false,
    }
    return baseState({
      automationRules: [rule],
      automationUnlocks: ['onec-core', 'budget-daily'],
      stores: [
        { id: 'store-1', name: 'Ларёк №1', stockLots: [{ productId: milk.id, quantity: 0 }] },
      ],
      ...overrides,
    })
  }

  it('shares one daily budget across repeated runs on the same day', () => {
    let n = 0
    const first = runAutomation(budgetState(), { at, idFactory: () => `id-${++n}` })

    // 10 units × 70 ₽ = 700 ₽ of the 1 000 ₽ budget.
    expect(first.companyCashCents).toBe(10_000_000 - 70_000)
    expect(first.automationBudget).toEqual({
      day: 1,
      spentByStoreCents: { 'store-1': 70_000 },
    })

    const second = runAutomation(first, { at, idFactory: () => `id-${++n}` })

    // 300 ₽ left → only 4 more units (280 ₽), not another full 10.
    expect(second.companyCashCents).toBe(10_000_000 - 98_000)
    expect(second.automationBudget).toEqual({
      day: 1,
      spentByStoreCents: { 'store-1': 98_000 },
    })

    const third = runAutomation(second, { at, idFactory: () => `id-${++n}` })

    // 20 ₽ left, one unit costs 70 ₽ → nothing to order.
    expect(third.companyCashCents).toBe(second.companyCashCents)
    expect(third.pendingOrders).toHaveLength(1)
    expect(third.pendingOrders[0]?.quantity).toBe(14)
  })

  it('gives a fresh budget on the next simulation day', () => {
    let n = 0
    const first = runAutomation(budgetState(), { at, idFactory: () => `id-${++n}` })
    expect(first.automationBudget?.spentByStoreCents['store-1']).toBe(70_000)

    const nextDay = runAutomation(
      { ...first, day: first.day + 1 },
      { at, idFactory: () => `id-${++n}` },
    )

    expect(nextDay.automationBudget).toEqual({
      day: 2,
      spentByStoreCents: { 'store-1': 70_000 },
    })
    expect(nextDay.companyCashCents).toBe(first.companyCashCents - 70_000)
  })

  it('uses the tightest budget across rules instead of the last rule', () => {
    const bread = { id: 'prod-bread', name: 'Хлеб', costCents: 3_000, priceCents: 5_000 }
    const tight: AutomationRule = {
      id: 'rule-tight',
      productId: bread.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
      dailyBudgetCents: 40_000,
    }
    const loose: AutomationRule = {
      id: 'rule-loose',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
      dailyBudgetCents: 100_000,
    }
    const state = budgetState({
      catalog: [milk, bread],
      // Tight rule first, loose rule last: the old code would keep 1 000 ₽.
      automationRules: [tight, loose],
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          stockLots: [
            { productId: milk.id, quantity: 0 },
            { productId: bread.id, quantity: 0 },
          ],
        },
      ],
    })

    let n = 0
    const next = runAutomation(state, { at, idFactory: () => `id-${++n}` })

    // Cap 400 ₽: bread 10 × 30 ₽ = 300 ₽, then milk gets 100 ₽ → 1 × 70 ₽.
    expect(next.automationBudget?.spentByStoreCents['store-1']).toBe(37_000)
    expect(next.companyCashCents).toBe(10_000_000 - 37_000)
    expect(next.pendingOrders).toHaveLength(2)
  })
})
