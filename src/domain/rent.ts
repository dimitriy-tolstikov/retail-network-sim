import { DAILY_RENT_CENTS } from './economy'
import { DomainError, type RentOperation, type SimulationState, type StoreState } from './types'

export interface ChargeDailyRentOptions {
  at: string
  idFactory: () => string
}

function withUpdatedStore(state: SimulationState, store: StoreState): SimulationState {
  return {
    ...state,
    stores: state.stores.map((item) => (item.id === store.id ? store : item)),
  }
}

/**
 * Charges daily rent for every store according to the current business stage.
 */
export function chargeDailyRent(
  state: SimulationState,
  options: ChargeDailyRentOptions,
): SimulationState {
  const amountCents = DAILY_RENT_CENTS[state.stage]
  let next = state

  for (const store of state.stores) {
    const current = next.stores.find((item) => item.id === store.id)!
    if (current.cashCents < amountCents) {
      throw new DomainError(
        'INSUFFICIENT_CASH',
        `Недостаточно средств в кассе «${current.name}» для оплаты аренды ${amountCents} коп.`,
      )
    }

    const nextStore: StoreState = {
      ...current,
      cashCents: current.cashCents - amountCents,
    }
    next = withUpdatedStore(next, nextStore)

    const operation: RentOperation = {
      id: options.idFactory(),
      type: 'rent',
      storeId: current.id,
      createdAt: options.at,
      amountCents,
      description: `Аренда (${state.stage})`,
    }

    next = {
      ...next,
      operations: [...next.operations, operation],
    }
  }

  return next
}
