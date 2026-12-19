import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { DAILY_RENT_CENTS } from './economy'
import { chargeDailyRent } from './rent'
import { DomainError } from './types'

describe('chargeDailyRent', () => {
  it('deducts stall rent from company cash and logs rent operations', () => {
    const state = createTestSimulation({
      stage: 'stall',
      companyCashCents: 500_000,
    })

    const next = chargeDailyRent(state, {
      at: '2026-01-01T20:00:00.000Z',
      idFactory: () => 'op-rent-1',
    })

    expect(next.companyCashCents).toBe(500_000 - DAILY_RENT_CENTS.stall)
    expect(next.operations[0]).toMatchObject({
      type: 'rent',
      amountCents: DAILY_RENT_CENTS.stall,
      storeId: 'store-1',
    })
  })

  it('charges shop rent per store from one company pool', () => {
    const state = createTestSimulation({
      stage: 'shop',
      companyCashCents: 10_000_000,
      stores: [
        { id: 'store-1', name: 'Магазин №1', stockLots: [] },
        { id: 'store-2', name: 'Магазин №2', stockLots: [] },
      ],
    })

    let n = 0
    const next = chargeDailyRent(state, {
      at: '2026-01-01T20:00:00.000Z',
      idFactory: () => `op-rent-${++n}`,
    })

    expect(next.companyCashCents).toBe(10_000_000 - DAILY_RENT_CENTS.shop * 2)
    expect(next.operations.filter((op) => op.type === 'rent')).toHaveLength(2)
  })

  it('rejects rent when company cash is insufficient', () => {
    const state = createTestSimulation({
      stage: 'stall',
      companyCashCents: 100,
    })

    try {
      chargeDailyRent(state, {
        at: '2026-01-01T20:00:00.000Z',
        idFactory: () => 'op-rent-1',
      })
      expect.fail('expected DomainError')
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError)
      expect((error as DomainError).message).toContain('800,00 ₽')
      expect((error as DomainError).message).not.toMatch(/коп/)
    }
  })
})
