import { describe, expect, it } from 'vitest'
import { STALL_STARTING_CASH_CENTS } from './economy'
import { createInitialState } from './initialState'
import { reconcileCompanyCash, reconcileOwnerCash } from './totals'

describe('createInitialState', () => {
  it('starts at day 1 with empty operations and stall stage', () => {
    const state = createInitialState()

    expect(state.day).toBe(1)
    expect(state.stage).toBe('stall')
    expect(state.operations).toEqual([])
    expect(state.ownerCashCents).toBe(0)
  })

  it('has exactly 5 catalog SKUs with Russian names and cost/price in cents', () => {
    const state = createInitialState()

    expect(state.catalog).toHaveLength(5)
    expect(state.catalog[0]?.id).toBe('prod-milk')
    expect(state.catalog[0]?.name).toBe('Молоко')

    for (const product of state.catalog) {
      expect(product.name.length).toBeGreaterThan(0)
      expect(Number.isInteger(product.costCents)).toBe(true)
      expect(Number.isInteger(product.priceCents)).toBe(true)
      expect(product.costCents).toBeGreaterThan(0)
      expect(product.priceCents).toBeGreaterThan(product.costCents)
    }
  })

  it('includes a default automation rule for the first product (disabled)', () => {
    const state = createInitialState()
    const firstProductId = state.catalog[0]?.id

    expect(state.automationRules).toHaveLength(1)
    expect(state.automationRules[0]).toMatchObject({
      productId: firstProductId,
      minStock: 15,
      orderQty: 40,
      enabled: false,
      scope: 'single',
      orderMode: 'fixed',
    })
    expect(state.automationRules[0]?.id.length).toBeGreaterThan(0)
  })

  it('uses realistic prices (bread 50₽, milk 100₽) and starting cash', () => {
    const state = createInitialState()
    const bread = state.catalog.find((p) => p.id === 'prod-bread')
    const milk = state.catalog.find((p) => p.id === 'prod-milk')

    expect(bread?.priceCents).toBe(5_000)
    expect(milk?.priceCents).toBe(10_000)
    expect(state.companyCashCents).toBe(STALL_STARTING_CASH_CENTS)
    expect(state.pendingOrders).toEqual([])
    expect(state.cashRegisters).toBe(1)
  })

  it('starts with a cash ledger anchor that reconciles', () => {
    const state = createInitialState()

    expect(state.cashLedger).toEqual({
      company: { openingCents: STALL_STARTING_CASH_CENTS, archivedEffectCents: 0 },
      owner: { openingCents: 0, archivedEffectCents: 0 },
    })
    expect(reconcileCompanyCash(state)).toMatchObject({ verifiable: true, ok: true })
    expect(reconcileOwnerCash(state)).toMatchObject({ verifiable: true, ok: true })
  })

  it('changes city layout when mapGenerationSeed changes', () => {
    const a = createInitialState({ mapGenerationSeed: 11 })
    const b = createInitialState({ mapGenerationSeed: 99 })
    expect(a.cityMap?.cells?.join('')).not.toEqual(b.cityMap?.cells?.join(''))
  })

  it('initializes adaptation with baseline demand and multipliers of 1', () => {
    const state = createInitialState()
    const productIds = state.catalog.map((p) => p.id)

    expect(Object.keys(state.adaptation.baselineDemand).sort()).toEqual([...productIds].sort())
    expect(Object.keys(state.adaptation.demandMultipliers).sort()).toEqual([...productIds].sort())

    for (const id of productIds) {
      const baseline = state.adaptation.baselineDemand[id]
      expect(baseline).toBeGreaterThanOrEqual(10)
      expect(baseline).toBeLessThanOrEqual(60)
      expect(state.adaptation.demandMultipliers[id]).toBe(1)
    }
  })
})
