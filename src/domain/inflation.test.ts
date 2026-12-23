import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { DEFAULT_ADAPTATION_ECONOMY, setAdaptationEconomy } from './adaptationConfig'
import { getProductMarketPriceCents } from './demand'
import {
  applyDailyInflation,
  grantDebugCompanyCash,
  priceCentsForTargetMargin,
  syncMarketPricesFromTargetMargin,
} from './inflation'
import { simulateDays } from './simulate'
import { reconcileCompanyCash } from './totals'
import type { Product } from './types'

const milk: Product = {
  id: 'prod-milk',
  name: 'Молоко',
  costCents: 10_000,
  priceCents: 20_000,
}

describe('priceCentsForTargetMargin', () => {
  it('derives shelf price from cost and margin-on-price', () => {
    expect(priceCentsForTargetMargin(7_000, 0.3)).toBe(10_000)
    expect(priceCentsForTargetMargin(10_000, 0.5)).toBe(20_000)
  })

  it('rounds to whole kopecks', () => {
    expect(priceCentsForTargetMargin(333, 0.3)).toBe(476)
  })
})

describe('applyDailyInflation', () => {
  it('does nothing when daily rate is zero', () => {
    const state = createTestSimulation({
      catalog: [milk],
      adaptation: {
        baselineDemand: {},
        demandMultipliers: {},
        marketPriceCents: { [milk.id]: 12_000 },
        economy: { ...DEFAULT_ADAPTATION_ECONOMY, dailyInflationRate: 0 },
      },
    })
    const next = applyDailyInflation(state)
    expect(next.catalog[0]).toEqual(milk)
  })

  it('raises cost and our tag price without forcing tag to margin floor', () => {
    const state = createTestSimulation({
      catalog: [{ ...milk, costCents: 10_000, priceCents: 15_000 }],
      adaptation: {
        baselineDemand: {},
        demandMultipliers: {},
        marketPriceCents: { [milk.id]: 13_000 },
        economy: {
          ...DEFAULT_ADAPTATION_ECONOMY,
          dailyInflationRate: 0.01,
          targetMarginRate: 0.25,
        },
      },
    })
    const next = applyDailyInflation(state)
    expect(next.catalog[0]!.costCents).toBe(10_100)
    expect(next.catalog[0]!.priceCents).toBe(15_150)
    expect(getProductMarketPriceCents(next, milk.id)).toBeGreaterThanOrEqual(
      priceCentsForTargetMargin(10_100, 0.25),
    )
  })
})

describe('syncMarketPricesFromTargetMargin', () => {
  it('sets market prices from economy target margin without changing our tag', () => {
    const state = createTestSimulation({
      catalog: [milk],
      adaptation: {
        baselineDemand: {},
        demandMultipliers: {},
        marketPriceCents: {},
        economy: { ...DEFAULT_ADAPTATION_ECONOMY, targetMarginRate: 0.3 },
      },
    })
    const next = syncMarketPricesFromTargetMargin(state)
    expect(next.catalog[0]!.priceCents).toBe(20_000)
    expect(next.adaptation.marketPriceCents?.[milk.id]).toBe(14_286)
  })
})

describe('grantDebugCompanyCash', () => {
  it('adds cents to company cash', () => {
    const state = createTestSimulation({ companyCashCents: 1_000 })
    const next = grantDebugCompanyCash(state, 50_050)
    expect(next.companyCashCents).toBe(51_050)
  })

  it('records the grant as an explicit manual adjustment in the ledger', () => {
    const state = createTestSimulation({
      companyCashCents: 1_000,
      cashLedger: {
        company: { openingCents: 1_000, archivedEffectCents: 0 },
        owner: { openingCents: 0, archivedEffectCents: 0 },
      },
    })

    const next = grantDebugCompanyCash(state, 50_050)
    const result = reconcileCompanyCash(next)

    expect(next.cashLedger?.company.manualAdjustmentCents).toBe(50_050)
    expect(result).toMatchObject({
      verifiable: true,
      manualAdjustmentsCents: 50_050,
      expectedCashCents: 51_050,
      actualCashCents: 51_050,
      ok: true,
    })
  })

  it('leaves legacy state without a ledger unverifiable after a grant', () => {
    const state = createTestSimulation({ companyCashCents: 1_000 })

    const next = grantDebugCompanyCash(state, 50_050)

    expect(next.cashLedger).toBeUndefined()
    expect(reconcileCompanyCash(next).verifiable).toBe(false)
  })
})

describe('simulateDays with inflation', () => {
  it('increases catalog prices over simulated days', () => {
    const start = createTestSimulation({
      day: 1,
      catalog: [milk],
      companyCashCents: 1_000_000,
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк',
          stockLots: [{ productId: milk.id, quantity: 0 }],
        },
      ],
      adaptation: {
        baselineDemand: { [milk.id]: 0 },
        demandMultipliers: { [milk.id]: 1 },
        marketPriceCents: { [milk.id]: 20_000 },
        economy: { ...DEFAULT_ADAPTATION_ECONOMY, dailyInflationRate: 0.001 },
      },
    })

    const after = simulateDays(start, { days: 3, idFactory: () => 'id' })
    expect(after.catalog[0]!.costCents).toBeGreaterThan(milk.costCents)
    expect(after.catalog[0]!.priceCents).toBeGreaterThan(milk.priceCents)
  })
})

describe('setAdaptationEconomy target margin', () => {
  it('updates market reference prices when target margin changes', () => {
    const state = createTestSimulation({ catalog: [milk] })
    const next = setAdaptationEconomy(state, { targetMarginRate: 0.4 })
    expect(next.catalog[0]!.priceCents).toBe(milk.priceCents)
    expect(next.adaptation.marketPriceCents?.[milk.id]).toBe(
      priceCentsForTargetMargin(milk.costCents, 0.4),
    )
  })
})
