import { adjustCompanyCash } from './companyCash'
import { DAILY_RENT_CENTS } from './economy'
import { formatMoney } from './money'
import { type RentOperation, type SimulationState } from './types'

export interface ChargeDailyRentOptions {
  at: string
  idFactory: () => string
}

/**
 * Charges daily rent for every store according to the current business stage.
 * All rent is paid from shared company cash.
 */
export function chargeDailyRent(
  state: SimulationState,
  options: ChargeDailyRentOptions,
): SimulationState {
  const amountCents = DAILY_RENT_CENTS[state.stage]
  const rentAmountLabel = formatMoney(amountCents)
  let next = state

  for (const store of state.stores) {
    next = adjustCompanyCash(
      next,
      -amountCents,
      `Недостаточно средств компании для оплаты аренды точки «${store.name}» (${rentAmountLabel})`,
    )

    const operation: RentOperation = {
      id: options.idFactory(),
      type: 'rent',
      storeId: store.id,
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
