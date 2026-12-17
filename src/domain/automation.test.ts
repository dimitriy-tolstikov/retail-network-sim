import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { getStoreStockQuantity, runAutomation, setAutomationRule } from './automation'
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
    stores: [
      {
        id: 'store-1',
        name: 'Ларёк №1',
        cashCents: 10_000_000,
        stock: [{ productId: milk.id, quantity: 2 }],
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
    }
    let n = 0
    const next = runAutomation(baseState({ automationRules: [rule] }), {
      at: '2026-01-02T12:00:00.000Z',
      idFactory: () => `id-${++n}`,
    })

    // stock unchanged until delivery; cash charged; pending order queued
    expect(getStoreStockQuantity(next.stores[0]!, milk.id)).toBe(2)
    expect(next.stores[0]?.cashCents).toBe(10_000_000 - 70_000)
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

  it('skips disabled rules and skips when stock is already sufficient', () => {
    const disabled: AutomationRule = {
      id: 'rule-off',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: false,
    }
    const sufficient: AutomationRule = {
      id: 'rule-ok',
      productId: milk.id,
      minStock: 2,
      orderQty: 10,
      enabled: true,
    }

    const next = runAutomation(
      baseState({
        automationRules: [disabled, sufficient],
        stores: [
          {
            id: 'store-1',
            name: 'Ларёк №1',
            cashCents: 10_000_000,
            stock: [{ productId: milk.id, quantity: 5 }],
          },
        ],
      }),
      { at: '2026-01-02T12:00:00.000Z', idFactory: () => 'id-1' },
    )

    expect(next.operations).toHaveLength(0)
    expect(next.pendingOrders).toHaveLength(0)
  })

  it('skips silently when store cannot afford the order (no ops)', () => {
    const rule: AutomationRule = {
      id: 'rule-1',
      productId: milk.id,
      minStock: 5,
      orderQty: 10,
      enabled: true,
    }

    const next = runAutomation(
      baseState({
        automationRules: [rule],
        stores: [
          {
            id: 'store-1',
            name: 'Ларёк №1',
            cashCents: 100,
            stock: [{ productId: milk.id, quantity: 0 }],
          },
        ],
      }),
      { at: '2026-01-02T12:00:00.000Z', idFactory: () => 'id-1' },
    )

    expect(next.operations).toHaveLength(0)
    expect(next.pendingOrders).toHaveLength(0)
    expect(next.stores[0]?.cashCents).toBe(100)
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
            cashCents: 10_000_000,
            stock: [{ productId: milk.id, quantity: 1 }],
          },
          {
            id: 'store-2',
            name: 'B',
            cashCents: 10_000_000,
            stock: [{ productId: milk.id, quantity: 10 }],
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
})
