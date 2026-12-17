import type { Product, SimulationState } from '@/domain/types'

export const milkProduct: Product = {
  id: 'prod-milk',
  name: 'Молоко',
  costCents: 7_000,
  priceCents: 10_000,
}

export function createTestSimulation(overrides: Partial<SimulationState> = {}): SimulationState {
  return {
    stage: 'stall',
    day: 1,
    ownerCashCents: 0,
    catalog: [milkProduct],
    operations: [],
    automationRules: [],
    adaptation: {
      baselineDemand: { [milkProduct.id]: 5 },
      demandMultipliers: { [milkProduct.id]: 1 },
    },
    pendingOrders: [],
    cashRegisters: 1,
    stores: [
      {
        id: 'store-1',
        name: 'Ларёк №1',
        cashCents: 10_000_000,
        stock: [],
      },
    ],
    ...overrides,
  }
}
