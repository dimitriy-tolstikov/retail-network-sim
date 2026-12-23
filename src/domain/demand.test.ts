import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { DEFAULT_ADAPTATION_ECONOMY } from './adaptationConfig'
import {
  DEFAULT_BASELINE_DEMAND,
  getDailyDemand,
  getPriceDemandFactor,
  getProductMarketPriceCents,
  resetAdaptation,
  updateAdaptationAfterSales,
} from './demand'
import type { SimulationState } from './types'

const milkId = 'prod-milk'

function stateWithAdaptation(
  adaptation: SimulationState['adaptation'],
  overrides: Partial<SimulationState> = {},
): SimulationState {
  return createTestSimulation({
    adaptation,
    ...overrides,
  })
}

describe('getPriceDemandFactor', () => {
  it('is 1 when our price equals market price', () => {
    expect(getPriceDemandFactor(10_000, 10_000)).toBe(1)
  })

  it('boosts demand when our price is below market', () => {
    expect(getPriceDemandFactor(10_000, 8_000)).toBeGreaterThan(1)
  })

  it('reduces demand when our price is above market', () => {
    expect(getPriceDemandFactor(10_000, 12_000)).toBeLessThan(1)
  })
})

describe('getDailyDemand', () => {
  it('returns round(baseline * multiplier), never below 0', () => {
    const state = stateWithAdaptation({
      baselineDemand: { [milkId]: 5 },
      demandMultipliers: { [milkId]: 1.4 },
      marketPriceCents: { [milkId]: 10_000 },
    })

    expect(getDailyDemand(state, milkId)).toBe(7)
  })

  it('scales demand by price vs market when our tag differs', () => {
    const base = stateWithAdaptation({
      baselineDemand: { [milkId]: 20 },
      demandMultipliers: { [milkId]: 1 },
      marketPriceCents: { [milkId]: 10_000 },
      economy: { ...DEFAULT_ADAPTATION_ECONOMY, dailyInflationRate: 0 },
    })
    const expensive = createTestSimulation({
      ...base,
      catalog: [{ id: milkId, name: 'Молоко', costCents: 5_000, priceCents: 12_000 }],
      adaptation: base.adaptation,
    })
    const cheap = createTestSimulation({
      ...base,
      catalog: [{ id: milkId, name: 'Молоко', costCents: 5_000, priceCents: 8_000 }],
      adaptation: base.adaptation,
    })

    const atMarket = getDailyDemand(base, milkId)
    expect(getDailyDemand(expensive, milkId)).toBeLessThan(atMarket)
    expect(getDailyDemand(cheap, milkId)).toBeGreaterThan(atMarket)
  })

  it('boosts demand with extra cash registers', () => {
    const state = stateWithAdaptation(
      {
        baselineDemand: { [milkId]: 20 },
        demandMultipliers: { [milkId]: 1 },
        marketPriceCents: { [milkId]: 10_000 },
      },
      { cashRegisters: 2 },
    )

    // 20 × 1 × 1.25 = 25
    expect(getDailyDemand(state, milkId)).toBe(25)
  })

  it('returns 0 when baseline is missing or result would be negative', () => {
    const state = stateWithAdaptation({
      baselineDemand: { [milkId]: 0 },
      demandMultipliers: { [milkId]: 1 },
      marketPriceCents: {},
    })

    expect(getDailyDemand(state, milkId)).toBe(0)
    expect(getDailyDemand(state, 'unknown')).toBe(0)
  })
})

describe('getProductMarketPriceCents', () => {
  it('reads stored market price and falls back from economy margin', () => {
    const state = createTestSimulation({
      catalog: [{ id: milkId, name: 'Молоко', costCents: 7_000, priceCents: 9_000 }],
      adaptation: {
        baselineDemand: {},
        demandMultipliers: {},
        marketPriceCents: { [milkId]: 11_000 },
        economy: { ...DEFAULT_ADAPTATION_ECONOMY, targetMarginRate: 0.3 },
      },
    })
    expect(getProductMarketPriceCents(state, milkId)).toBe(11_000)

    const noStored = createTestSimulation({
      catalog: [{ id: milkId, name: 'Молоко', costCents: 7_000, priceCents: 9_000 }],
      adaptation: {
        baselineDemand: {},
        demandMultipliers: {},
        marketPriceCents: {},
        economy: { ...DEFAULT_ADAPTATION_ECONOMY, targetMarginRate: 0.3 },
      },
    })
    expect(getProductMarketPriceCents(noStored, milkId)).toBe(10_000)
  })
})

describe('updateAdaptationAfterSales', () => {
  it('nudges multiplier toward sold/baseline without rewriting operations', () => {
    const ops = [
      {
        id: 'op-1',
        type: 'sale' as const,
        storeId: 'store-1',
        createdAt: '2026-01-01T10:00:00.000Z',
        productId: milkId,
        quantity: 10,
        unitPriceCents: 120,
        totalRevenueCents: 1200,
      },
    ]
    const state = stateWithAdaptation(
      {
        baselineDemand: { [milkId]: 5 },
        demandMultipliers: { [milkId]: 1 },
        marketPriceCents: {},
      },
      { operations: ops },
    )

    // sold 10, baseline 5 → ratio 2.0; new = 0.7*1 + 0.3*2 = 1.3
    const next = updateAdaptationAfterSales(state, [{ productId: milkId, quantity: 10 }])

    expect(next.adaptation.demandMultipliers[milkId]).toBeCloseTo(1.3)
    expect(next.operations).toEqual(ops)
    expect(next.adaptation.baselineDemand[milkId]).toBe(5)
  })

  it('clamps multiplier to [0.5, 2.0]', () => {
    const low = updateAdaptationAfterSales(
      stateWithAdaptation({
        baselineDemand: { [milkId]: 10 },
        demandMultipliers: { [milkId]: 0.6 },
        marketPriceCents: {},
      }),
      [{ productId: milkId, quantity: 1 }],
    )
    // 0.7*0.6 + 0.3*(0.1) = 0.42 + 0.03 = 0.45 → clamp 0.5
    expect(low.adaptation.demandMultipliers[milkId]).toBe(0.5)

    const high = updateAdaptationAfterSales(
      stateWithAdaptation({
        baselineDemand: { [milkId]: 1 },
        demandMultipliers: { [milkId]: 1.8 },
        marketPriceCents: {},
      }),
      [{ productId: milkId, quantity: 100 }],
    )
    // 0.7*1.8 + 0.3*100 = 1.26 + 30 = 31.26 → clamp 2
    expect(high.adaptation.demandMultipliers[milkId]).toBe(2)
  })

  it('aggregates quantities per product and leaves unsold products unchanged', () => {
    const breadId = 'prod-bread'
    const state = createTestSimulation({
      catalog: [
        { id: milkId, name: 'Молоко', costCents: 80, priceCents: 120 },
        { id: breadId, name: 'Хлеб', costCents: 45, priceCents: 70 },
      ],
      adaptation: {
        baselineDemand: { [milkId]: 5, [breadId]: 8 },
        demandMultipliers: { [milkId]: 1, [breadId]: 1.2 },
        marketPriceCents: {},
      },
    })

    const next = updateAdaptationAfterSales(state, [
      { productId: milkId, quantity: 3 },
      { productId: milkId, quantity: 2 },
    ])

    // sold 5 / baseline 5 = 1 → 0.7*1 + 0.3*1 = 1
    expect(next.adaptation.demandMultipliers[milkId]).toBe(1)
    expect(next.adaptation.demandMultipliers[breadId]).toBe(1.2)
  })

  it('normalizes sales summed across stores by the store count', () => {
    const state = stateWithAdaptation({
      baselineDemand: { [milkId]: 5 },
      demandMultipliers: { [milkId]: 1 },
      marketPriceCents: {},
    })

    const oneStore = updateAdaptationAfterSales(state, [{ productId: milkId, quantity: 10 }])
    const twoStores = updateAdaptationAfterSales(state, [{ productId: milkId, quantity: 20 }], {
      storeCount: 2,
    })

    // 20 units from 2 stores = 10 per store, same ratio as 10 units from 1 store.
    expect(twoStores.adaptation.demandMultipliers[milkId]).toBeCloseTo(
      oneStore.adaptation.demandMultipliers[milkId]!,
    )
  })
})

describe('resetAdaptation', () => {
  it('restores multipliers to 1 and baselines to DEFAULT_BASELINE_DEMAND', () => {
    const state = createTestSimulation({
      catalog: [
        { id: milkId, name: 'Молоко', costCents: 80, priceCents: 120 },
        { id: 'prod-bread', name: 'Хлеб', costCents: 45, priceCents: 70 },
      ],
      adaptation: {
        baselineDemand: { [milkId]: 99, 'prod-bread': 99 },
        demandMultipliers: { [milkId]: 1.7, 'prod-bread': 0.5 },
        marketPriceCents: { [milkId]: 50_000 },
      },
    })

    const next = resetAdaptation(state)

    expect(next.adaptation.demandMultipliers[milkId]).toBe(1)
    expect(next.adaptation.demandMultipliers['prod-bread']).toBe(1)
    expect(next.adaptation.baselineDemand[milkId]).toBe(DEFAULT_BASELINE_DEMAND[milkId])
    expect(next.adaptation.baselineDemand['prod-bread']).toBe(DEFAULT_BASELINE_DEMAND['prod-bread'])
    expect(next.adaptation.marketPriceCents?.[milkId]).toBeGreaterThan(80)
  })
})
