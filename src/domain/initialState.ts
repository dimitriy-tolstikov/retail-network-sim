import { DEFAULT_ADAPTATION_ECONOMY } from './adaptationConfig'
import { createDefaultCityMap } from './cityMap'
import { DEFAULT_BASELINE_DEMAND } from './demand'
import { marketPriceCentsFromCost } from './pricing'
import { STALL_STARTING_CASH_CENTS } from './economy'
import type { AdaptationState, Product, SimulationState } from './types'

/** Realistic retail prices (rubles × 100). Cost ≈ 60–70% of shelf price. */
const STALL_CATALOG: Product[] = [
  { id: 'prod-milk', name: 'Молоко', costCents: 7_000, priceCents: 10_000, shelfLifeDays: 7 },
  { id: 'prod-bread', name: 'Хлеб', costCents: 3_000, priceCents: 5_000, shelfLifeDays: 3 },
  { id: 'prod-eggs', name: 'Яйца', costCents: 8_000, priceCents: 12_000, shelfLifeDays: 14 },
  { id: 'prod-water', name: 'Вода', costCents: 2_000, priceCents: 4_000 },
  { id: 'prod-cheese', name: 'Сыр', costCents: 25_000, priceCents: 35_000, shelfLifeDays: 21 },
]

function createStallAdaptation(): AdaptationState {
  const demandMultipliers: Record<string, number> = {}
  const baselineDemand: Record<string, number> = {}
  const marketPriceCents: Record<string, number> = {}
  const marginRate = DEFAULT_ADAPTATION_ECONOMY.targetMarginRate
  for (const product of STALL_CATALOG) {
    demandMultipliers[product.id] = 1
    baselineDemand[product.id] = DEFAULT_BASELINE_DEMAND[product.id]!
    marketPriceCents[product.id] = marketPriceCentsFromCost(product.costCents, marginRate)
  }
  return {
    baselineDemand,
    demandMultipliers,
    marketPriceCents,
    economy: { ...DEFAULT_ADAPTATION_ECONOMY },
  }
}

export interface CreateInitialStateOptions {
  /** When set, produces a distinct procedural city layout (used on simulator reset). */
  mapGenerationSeed?: number
}

/**
 * Default automation rule is disabled so the player can review thresholds
 * before enabling auto-orders (minStock=15, orderQty=40).
 */
export function createInitialState(options?: CreateInitialStateOptions): SimulationState {
  const firstProductId = STALL_CATALOG[0]!.id
  const adaptation = createStallAdaptation()
  const cityMap = createDefaultCityMap(STALL_CATALOG, adaptation, {
    generationSeed: options?.mapGenerationSeed,
  })

  return {
    stage: 'stall',
    day: 1,
    ownerCashCents: 0,
    companyCashCents: STALL_STARTING_CASH_CENTS,
    cashLedger: {
      company: { openingCents: STALL_STARTING_CASH_CENTS, archivedEffectCents: 0 },
      owner: { openingCents: 0, archivedEffectCents: 0 },
    },
    catalog: STALL_CATALOG.map((product) => ({ ...product })),
    operations: [],
    pendingOrders: [],
    cashRegisters: 1,
    automationUnlocks: [],
    salesRolling: {},
    automationRules: [
      {
        id: 'rule-auto-order-1',
        productId: firstProductId,
        minStock: 15,
        orderQty: 40,
        enabled: false,
        scope: 'single',
        orderMode: 'fixed',
      },
    ],
    adaptation,
    cityMap,
    dailyRevenueHistory: [],
    debtCents: 0,
    debtOverdueDays: 0,
    purchasedPlacement: null,
    stores: [
      {
        id: 'store-1',
        name: 'Ларёк №1',
        stockLots: [],
      },
    ],
  }
}
