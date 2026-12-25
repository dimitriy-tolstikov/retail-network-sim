import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { DAILY_RENT_CENTS } from './economy'
import { chargeDailyRent } from './rent'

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

  it('moves the rent shortfall to debt instead of rejecting when cash is insufficient', () => {
    const state = createTestSimulation({
      stage: 'stall',
      companyCashCents: 100,
    })

    const next = chargeDailyRent(state, {
      at: '2026-01-01T20:00:00.000Z',
      idFactory: () => 'op-rent-1',
    })

    expect(next.companyCashCents).toBe(0)
    expect(next.debtCents).toBe(DAILY_RENT_CENTS.stall - 100)
    expect(next.operations[0]).toMatchObject({
      type: 'rent',
      amountCents: DAILY_RENT_CENTS.stall,
      unpaidCents: DAILY_RENT_CENTS.stall - 100,
    })
    const rentOp = next.operations.find((op) => op.type === 'rent')
    expect(rentOp?.type === 'rent' && rentOp.description).toContain('300,00 ₽')
  })
})
