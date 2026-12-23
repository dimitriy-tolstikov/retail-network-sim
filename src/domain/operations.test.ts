import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { setAdaptationEconomy } from './adaptationConfig'
import { applySale, applyWithdraw } from './operations'
import { DomainError, type Product, type SimulationState, type StoreState } from './types'

const milk: Product = {
  id: 'prod-milk',
  name: 'Milk',
  costCents: 7_000,
  priceCents: 10_000,
}

function createState(
  options: {
    companyCashCents?: number
    store?: Partial<StoreState>
  } = {},
): SimulationState {
  const { companyCashCents = 10_000_000, store = {} } = options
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

describe('applySale', () => {
  it('decreases stock and increases company cash by revenue', () => {
    const state = createState({
      companyCashCents: 5_000_000,
      store: { stockLots: [{ productId: milk.id, quantity: 5 }] },
    })

    const next = applySale(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 2,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-2',
    })

    expect(next.companyCashCents).toBe(5_000_000 + 20_000)
    expect(next.stores[0]?.stockLots).toEqual([{ productId: milk.id, quantity: 3 }])
    expect(next.operations[0]).toMatchObject({
      id: 'op-2',
      type: 'sale',
      totalRevenueCents: 20_000,
    })
  })

  it('records gross tag price and withheld tax separately', () => {
    const base = createState({
      companyCashCents: 5_000_000,
      store: { stockLots: [{ productId: milk.id, quantity: 5 }] },
    })
    const state = setAdaptationEconomy(base, { salesTaxRate: 0.25 })

    const next = applySale(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 2,
      at: '2026-01-01T11:00:00.000Z',
      operationId: 'op-2',
    })

    expect(next.companyCashCents).toBe(5_000_000 + 15_000)
    expect(next.operations[0]).toMatchObject({
      unitPriceCents: 10_000,
      totalRevenueCents: 15_000,
      taxCents: 5_000,
    })
  })

  it('rejects sale when stock is insufficient', () => {
    const state = createState({
      store: { stockLots: [{ productId: milk.id, quantity: 1 }] },
    })

    expect(() =>
      applySale(state, {
        storeId: 'store-1',
        productId: milk.id,
        quantity: 2,
        at: '2026-01-01T11:00:00.000Z',
        operationId: 'op-2',
      }),
    ).toThrow(DomainError)
  })
})

describe('applyWithdraw', () => {
  it('decreases company cash and increases owner cash', () => {
    const state = createState({ companyCashCents: 5_000_000 })

    const next = applyWithdraw(state, {
      storeId: 'store-1',
      amountCents: 1_500_000,
      at: '2026-01-01T12:00:00.000Z',
      operationId: 'op-w1',
    })

    expect(next.companyCashCents).toBe(3_500_000)
    expect(next.ownerCashCents).toBe(1_500_000)
    expect(next.operations).toHaveLength(1)
    expect(next.operations[0]).toMatchObject({
      id: 'op-w1',
      type: 'withdraw',
      storeId: 'store-1',
      amountCents: 1_500_000,
      createdAt: '2026-01-01T12:00:00.000Z',
    })
  })

  it('rejects invalid amount with Russian message', () => {
    const state = createState()

    expect(() =>
      applyWithdraw(state, {
        storeId: 'store-1',
        amountCents: 0,
        at: '2026-01-01T12:00:00.000Z',
        operationId: 'op-w1',
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_AMOUNT',
        message: expect.stringMatching(/сумма|положительн/i),
      }),
    )
  })

  it('rejects withdraw when company cash is insufficient', () => {
    const state = createState({ companyCashCents: 100 })

    try {
      applyWithdraw(state, {
        storeId: 'store-1',
        amountCents: 500,
        at: '2026-01-01T12:00:00.000Z',
        operationId: 'op-w1',
      })
      expect.fail('expected DomainError')
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError)
      expect((error as DomainError).code).toBe('INSUFFICIENT_CASH')
      expect((error as DomainError).message).toMatch(/недостаточно/i)
      expect((error as DomainError).message).toContain('5,00 ₽')
      expect((error as DomainError).message).not.toMatch(/коп/)
    }
  })
})
