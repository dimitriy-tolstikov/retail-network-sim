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

    // 20 × 1 × 1.35 = 27
    expect(getDailyDemand(state, milkId)).toBe(27)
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
  function adaptationState(
    multiplier = 1,
    economy: Partial<typeof DEFAULT_ADAPTATION_ECONOMY> = {},
  ): SimulationState {
    return stateWithAdaptation({
      baselineDemand: { [milkId]: 10 },
      demandMultipliers: { [milkId]: multiplier },
      marketPriceCents: {},
      economy: { ...DEFAULT_ADAPTATION_ECONOMY, ...economy },
    })
  }

  it('raises the multiplier when demand exceeded the stock available for the day', () => {
    const state = adaptationState()

    const next = updateAdaptationAfterSales(state, [
      { productId: milkId, quantity: 4, demand: 10, stock: 4 },
    ])

    // unmet share = 6/10, weight 0.3 → 1 + 0.18
    expect(next.adaptation.demandMultipliers[milkId]).toBeCloseTo(1.18)
    expect(next.adaptation.baselineDemand[milkId]).toBe(10)
  })

  it('lowers the multiplier when stock stayed unsold all day', () => {
    const state = adaptationState()

    const next = updateAdaptationAfterSales(state, [
      { productId: milkId, quantity: 0, demand: 0, stock: 10 },
    ])

    expect(next.adaptation.demandMultipliers[milkId]).toBeCloseTo(0.7)
  })

  it('keeps the multiplier on a fully served day: there is no new information', () => {
    const state = adaptationState()

    const next = updateAdaptationAfterSales(state, [
      { productId: milkId, quantity: 8, demand: 8, stock: 20 },
    ])

    expect(next.adaptation.demandMultipliers[milkId]).toBe(1)
  })

  it('settles instead of collapsing or saturating under a constant price factor', () => {
    const runDays = (priceFactor: number, days: number): number => {
      let state = adaptationState()
      for (let day = 0; day < days; day += 1) {
        const multiplier = state.adaptation.demandMultipliers[milkId]!
        const demand = Math.round(10 * multiplier * priceFactor)
        state = updateAdaptationAfterSales(state, [
          { productId: milkId, quantity: demand, demand, stock: 1_000 },
        ])
      }
      return state.adaptation.demandMultipliers[milkId]!
    }

    for (const priceFactor of [0.8, 1.2]) {
      const after30 = runDays(priceFactor, 30)
      const after60 = runDays(priceFactor, 60)
      expect(after30).toBeGreaterThan(0.5)
      expect(after30).toBeLessThan(2)
      expect(after60).toBeCloseTo(after30)
    }
  })

  it('clamps the multiplier to [0.5, 2.0]', () => {
    const low = updateAdaptationAfterSales(adaptationState(0.55), [
      { productId: milkId, quantity: 0, demand: 0, stock: 5 },
    ])
    // 0.55 - 0.3 = 0.25 → clamp 0.5
    expect(low.adaptation.demandMultipliers[milkId]).toBe(0.5)

    const high = updateAdaptationAfterSales(adaptationState(1.9), [
      { productId: milkId, quantity: 0, demand: 100, stock: 1 },
    ])
    // 1.9 + 0.3 × 0.99 = 2.197 → clamp 2
    expect(high.adaptation.demandMultipliers[milkId]).toBe(2)
  })

  it('moves faster with a higher demandSensitivity', () => {
    const daily = [{ productId: milkId, quantity: 2, demand: 10, stock: 5 }]
    const slow = updateAdaptationAfterSales(adaptationState(1, { demandSensitivity: 1 }), daily)
    const fast = updateAdaptationAfterSales(adaptationState(1, { demandSensitivity: 2 }), daily)

    expect(fast.adaptation.demandMultipliers[milkId]!).toBeGreaterThan(
      slow.adaptation.demandMultipliers[milkId]!,
    )
  })

  it('aggregates several entries per product into one daily step', () => {
    const state = adaptationState()

    const next = updateAdaptationAfterSales(state, [
      { productId: milkId, quantity: 0, demand: 0, stock: 6 },
      { productId: milkId, quantity: 0, demand: 0, stock: 6 },
    ])

    // One aggregated dead-stock day, not two steps.
    expect(next.adaptation.demandMultipliers[milkId]).toBeCloseTo(0.7)
  })

  it('leaves products without a daily entry unchanged', () => {
    const breadId = 'prod-bread'
    const state = createTestSimulation({
      catalog: [
        { id: milkId, name: 'Молоко', costCents: 80, priceCents: 120 },
        { id: breadId, name: 'Хлеб', costCents: 45, priceCents: 70 },
      ],
      adaptation: {
        baselineDemand: { [milkId]: 10, [breadId]: 8 },
        demandMultipliers: { [milkId]: 1, [breadId]: 1.2 },
        marketPriceCents: {},
      },
    })

    const next = updateAdaptationAfterSales(state, [
      { productId: milkId, quantity: 5, demand: 5, stock: 30 },
    ])

    expect(next.adaptation.demandMultipliers[breadId]).toBe(1.2)
  })

  it('keeps the legacy sold/baseline ratio when stock data is absent', () => {
    const state = stateWithAdaptation({
      baselineDemand: { [milkId]: 5 },
      demandMultipliers: { [milkId]: 1 },
      marketPriceCents: {},
    })

    // sold 10, baseline 5 → ratio 2 → 0.7 × 1 + 0.3 × 2
    const next = updateAdaptationAfterSales(state, [{ productId: milkId, quantity: 10 }])

    expect(next.adaptation.demandMultipliers[milkId]).toBeCloseTo(1.3)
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
