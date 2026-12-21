import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import {
  DEFAULT_ADAPTATION_ECONOMY,
  getEffectiveUpgradeCostCents,
  getProductUnitOrderCostCents,
  netSaleRevenueCents,
  resolveAdaptationEconomy,
  setAdaptationEconomy,
  setProductDemandParams,
  updateCatalogProduct,
} from './adaptationConfig'
import { applySale } from './operations'
import { placeOrder } from './orders'
import { updateAdaptationAfterSales } from './demand'
import { SHOP_UPGRADE_COST_CENTS } from './economy'
import type { Product, SimulationState } from './types'

const milk: Product = {
  id: 'prod-milk',
  name: 'Молоко',
  costCents: 10_000,
  priceCents: 20_000,
}

function stateWithEconomy(
  economy: Partial<typeof DEFAULT_ADAPTATION_ECONOMY>,
  overrides: Partial<SimulationState> = {},
): SimulationState {
  return createTestSimulation({
    catalog: [milk],
    companyCashCents: 50_000_000,
    stores: [{ id: 'store-1', name: 'Ларёк', stockLots: [{ productId: milk.id, quantity: 10 }] }],
    adaptation: {
      baselineDemand: { [milk.id]: 10 },
      demandMultipliers: { [milk.id]: 1 },
      economy: { ...DEFAULT_ADAPTATION_ECONOMY, ...economy },
    },
    ...overrides,
  })
}

describe('resolveAdaptationEconomy', () => {
  it('fills defaults when economy is missing', () => {
    const state = createTestSimulation({
      adaptation: { baselineDemand: {}, demandMultipliers: {} },
    })
    expect(resolveAdaptationEconomy(state.adaptation)).toEqual(DEFAULT_ADAPTATION_ECONOMY)
  })
})

describe('netSaleRevenueCents and applySale', () => {
  it('withholds sales tax from cash and recorded revenue', () => {
    const state = stateWithEconomy({ salesTaxRate: 0.2 })
    const next = applySale(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 1,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'sale-1',
    })

    expect(netSaleRevenueCents(20_000, { ...DEFAULT_ADAPTATION_ECONOMY, salesTaxRate: 0.2 })).toBe(
      16_000,
    )
    expect(next.companyCashCents).toBe(50_000_000 + 16_000)
    expect(next.operations[0]).toMatchObject({ totalRevenueCents: 16_000 })
  })
})

describe('getProductUnitOrderCostCents and placeOrder', () => {
  it('charges supply duty on top of catalog cost', () => {
    const state = stateWithEconomy({ supplyDutyRate: 0.1 })
    const unit = getProductUnitOrderCostCents(state, milk)
    expect(unit).toBe(11_000)

    const next = placeOrder(state, {
      storeId: 'store-1',
      productId: milk.id,
      quantity: 2,
      at: '2026-01-01T10:00:00.000Z',
      operationId: 'ord-1',
      orderId: 'pend-1',
    })

    expect(next.companyCashCents).toBe(50_000_000 - 22_000)
    expect(next.operations[0]).toMatchObject({ totalCostCents: 22_000, unitCostCents: 11_000 })
  })
})

describe('demandSensitivity', () => {
  it('scales how fast multipliers move toward sold/baseline', () => {
    const base = stateWithEconomy({ demandSensitivity: 1 })
    const fast = stateWithEconomy({ demandSensitivity: 2 })

    const sold = [{ productId: milk.id, quantity: 20 }]
    const afterBase = updateAdaptationAfterSales(base, sold)
    const afterFast = updateAdaptationAfterSales(fast, sold)

    expect(afterFast.adaptation.demandMultipliers[milk.id]!).toBeGreaterThan(
      afterBase.adaptation.demandMultipliers[milk.id]!,
    )
  })
})

describe('stageProgressFactor', () => {
  it('scales upgrade cost for stage evaluation', () => {
    const state = stateWithEconomy({ stageProgressFactor: 0.5 })
    expect(getEffectiveUpgradeCostCents(state, 'stall')).toBe(SHOP_UPGRADE_COST_CENTS / 2)
  })
})

describe('setAdaptationEconomy', () => {
  it('clamps rates to safe ranges', () => {
    const state = createTestSimulation()
    const next = setAdaptationEconomy(state, {
      salesTaxRate: 0.9,
      supplyDutyRate: -1,
      demandSensitivity: 10,
      stageProgressFactor: 0,
    })
    expect(next.adaptation.economy).toEqual({
      salesTaxRate: 0.5,
      supplyDutyRate: 0,
      demandSensitivity: 3,
      stageProgressFactor: 0.25,
      dailyInflationRate: 0.0002,
      targetMarginRate: 0.3,
    })
  })
})

describe('setProductDemandParams', () => {
  it('updates baseline and multiplier for a catalog SKU', () => {
    const state = createTestSimulation({ catalog: [milk] })
    const next = setProductDemandParams(state, milk.id, {
      baselineDemand: 42,
      demandMultiplier: 1.5,
    })
    expect(next.adaptation.baselineDemand[milk.id]).toBe(42)
    expect(next.adaptation.demandMultipliers[milk.id]).toBe(1.5)
  })
})

describe('updateCatalogProduct', () => {
  it('updates cost and shelf price', () => {
    const state = createTestSimulation({ catalog: [milk] })
    const next = updateCatalogProduct(state, milk.id, { costCents: 9_000, priceCents: 15_000 })
    expect(next.catalog[0]).toMatchObject({ costCents: 9_000, priceCents: 15_000 })
  })
})
