import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { CASH_REGISTER_COST_CENTS, GREENFIELD_STORE_COST_CENTS } from './economy'
import { getCreditLimitCents, getSellableAssets, repayDebt, sellAsset, takeCredit } from './debt'
import { DomainError } from './types'

const at = '2026-01-01T00:00:00.000Z'

describe('credit', () => {
  it('takes credit within limit: cash and debt grow together', () => {
    const state = createTestSimulation({ companyCashCents: 0, debtCents: 0 })
    const next = takeCredit(state, { amountCents: 1_000_000, at, operationId: 'op-credit' })
    expect(next.companyCashCents).toBe(1_000_000)
    expect(next.debtCents).toBe(1_000_000)
    expect(next.operations[0]).toMatchObject({ type: 'credit', amountCents: 1_000_000 })
  })

  it('rejects credit above the stage limit', () => {
    const state = createTestSimulation({ companyCashCents: 0, debtCents: 0 })
    const limit = getCreditLimitCents(state)
    expect(() =>
      takeCredit(state, { amountCents: limit + 1, at, operationId: 'op-credit' }),
    ).toThrow(DomainError)
  })

  it('repays debt from available cash', () => {
    const state = createTestSimulation({ companyCashCents: 400_000, debtCents: 1_000_000 })
    const next = repayDebt(state, { at, operationId: 'op-repay' })
    expect(next.companyCashCents).toBe(0)
    expect(next.debtCents).toBe(600_000)
    expect(next.operations[0]).toMatchObject({ type: 'debt_repay', amountCents: 400_000 })
  })
})

describe('sellAsset', () => {
  it('sells an extra cash register at 70% of cost', () => {
    const state = createTestSimulation({ companyCashCents: 0, cashRegisters: 2 })
    const next = sellAsset(state, { kind: 'register', at, operationId: 'op-sell' })
    expect(next.cashRegisters).toBe(1)
    expect(next.companyCashCents).toBe(Math.round(CASH_REGISTER_COST_CENTS * 0.7))
    expect(next.operations[0]).toMatchObject({ type: 'asset_sale' })
  })

  it('refuses to sell the last cash register', () => {
    const state = createTestSimulation({ cashRegisters: 1 })
    expect(() => sellAsset(state, { kind: 'register', at, operationId: 'op-sell' })).toThrow(
      DomainError,
    )
  })

  it('lists sellable assets with voluntary and collector values', () => {
    const state = createTestSimulation({
      cashRegisters: 2,
      automationUnlocks: ['onec-core'],
    })
    const assets = getSellableAssets(state)
    expect(assets.map((a) => a.kind)).toContain('register')
    expect(assets.map((a) => a.kind)).toContain('unlock')
    for (const asset of assets) {
      expect(asset.collectorValueCents).toBeLessThan(asset.voluntaryValueCents)
    }
  })

  it('sells an extra store (not the only one)', () => {
    const state = createTestSimulation({
      stage: 'network',
      companyCashCents: 0,
      stores: [
        { id: 'store-1', name: 'Магазин №1', stockLots: [] },
        { id: 'store-2', name: 'Магазин №2', stockLots: [] },
      ],
    })
    const next = sellAsset(state, { kind: 'store', at, operationId: 'op-sell' })
    expect(next.stores).toHaveLength(1)
    expect(next.companyCashCents).toBeGreaterThan(0)
    expect(GREENFIELD_STORE_COST_CENTS).toBeGreaterThan(0)
  })
})
