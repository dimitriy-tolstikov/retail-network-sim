import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { DAILY_RENT_CENTS } from './economy'
import { chargeDailyRent } from './rent'
import { DomainError } from './types'

describe('chargeDailyRent', () => {
  it('deducts stall rent from each store and logs rent operations', () => {
    const state = createTestSimulation({
      stage: 'stall',
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          cashCents: 500_000,
          stock: [],
        },
      ],
    })

    const next = chargeDailyRent(state, {
      at: '2026-01-01T20:00:00.000Z',
      idFactory: () => 'op-rent-1',
    })

    expect(next.stores[0]?.cashCents).toBe(500_000 - DAILY_RENT_CENTS.stall)
    expect(next.operations[0]).toMatchObject({
      type: 'rent',
      amountCents: DAILY_RENT_CENTS.stall,
      storeId: 'store-1',
    })
  })

  it('charges shop rent per store', () => {
    const state = createTestSimulation({
      stage: 'shop',
      stores: [
        { id: 'store-1', name: 'Магазин №1', cashCents: 5_000_000, stock: [] },
        { id: 'store-2', name: 'Магазин №2', cashCents: 5_000_000, stock: [] },
      ],
    })

    let n = 0
    const next = chargeDailyRent(state, {
      at: '2026-01-01T20:00:00.000Z',
      idFactory: () => `op-rent-${++n}`,
    })

    expect(next.stores[0]?.cashCents).toBe(5_000_000 - DAILY_RENT_CENTS.shop)
    expect(next.stores[1]?.cashCents).toBe(5_000_000 - DAILY_RENT_CENTS.shop)
    expect(next.operations.filter((op) => op.type === 'rent')).toHaveLength(2)
  })

  it('rejects rent when store cash is insufficient', () => {
    const state = createTestSimulation({
      stage: 'stall',
      stores: [{ id: 'store-1', name: 'Ларёк №1', cashCents: 100, stock: [] }],
    })

    expect(() =>
      chargeDailyRent(state, {
        at: '2026-01-01T20:00:00.000Z',
        idFactory: () => 'op-rent-1',
      }),
    ).toThrow(DomainError)
  })
})
