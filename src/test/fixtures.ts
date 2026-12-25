import { vi } from 'vitest'
import { DEFAULT_ADAPTATION_ECONOMY } from '@/domain/adaptationConfig'
import { ensureCityMap } from '@/domain/cityMap'
import { ensureAdaptationMarketPrices } from '@/domain/demand'
import { marketPriceCentsFromCost } from '@/domain/pricing'
import type { Product, SimulationState } from '@/domain/types'
import type { ScreenProps } from '@/ui/screens/types'

export const milkProduct: Product = {
  id: 'prod-milk',
  name: 'Молоко',
  costCents: 7_000,
  priceCents: 10_000,
}

export function createTestSimulation(overrides: Partial<SimulationState> = {}): SimulationState {
  const base: SimulationState = {
    stage: 'stall',
    day: 1,
    ownerCashCents: 0,
    catalog: [milkProduct],
    operations: [],
    automationRules: [],
    automationUnlocks: [],
    salesRolling: {},
    adaptation: {
      baselineDemand: { [milkProduct.id]: 5 },
      demandMultipliers: { [milkProduct.id]: 1 },
      marketPriceCents: {
        [milkProduct.id]: marketPriceCentsFromCost(
          milkProduct.costCents,
          DEFAULT_ADAPTATION_ECONOMY.targetMarginRate,
        ),
      },
      economy: { ...DEFAULT_ADAPTATION_ECONOMY },
    },
    pendingOrders: [],
    debtCents: 0,
    debtOverdueDays: 0,
    purchasedPlacement: null,
    cashRegisters: 1,
    companyCashCents: 10_000_000,
    stores: [
      {
        id: 'store-1',
        name: 'Ларёк №1',
        stockLots: [],
      },
    ],
    ...overrides,
  }
  return ensureCityMap(ensureAdaptationMarketPrices(base))
}

export function createScreenProps(
  overrides: Partial<ScreenProps> & Pick<ScreenProps, 'state'>,
): ScreenProps {
  return {
    runDomainAction: vi.fn(),
    activeStoreId: overrides.state.stores[0]?.id ?? 'store-1',
    setActiveStoreId: vi.fn(),
    ...overrides,
  }
}
