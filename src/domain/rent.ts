import { payMandatoryExpense } from './debt'
import { DAILY_RENT_CENTS } from './economy'
import { formatMoney } from './money'
import { type RentOperation, type SimulationState } from './types'

export interface ChargeDailyRentOptions {
  at: string
  idFactory: () => string
}

/**
 * Charges daily rent for every store according to the current business stage.
 * All rent is paid from shared company cash; any shortfall becomes debt
 * instead of blocking the simulation day.
 */
export function chargeDailyRent(
  state: SimulationState,
  options: ChargeDailyRentOptions,
): SimulationState {
  const amountCents = DAILY_RENT_CENTS[state.stage]
  const rentAmountLabel = formatMoney(amountCents)
  let next = state

  for (const store of state.stores) {
    const paid = payMandatoryExpense(next, amountCents)
    next = paid.state

    const operation: RentOperation = {
      id: options.idFactory(),
      type: 'rent',
      storeId: store.id,
      createdAt: options.at,
      amountCents,
      ...(paid.unpaidCents > 0 ? { unpaidCents: paid.unpaidCents } : {}),
      description:
        paid.unpaidCents > 0
          ? `Аренда (${state.stage}): ${rentAmountLabel}, в долг ${formatMoney(paid.unpaidCents)}`
          : `Аренда (${state.stage})`,
    }

    next = {
      ...next,
      operations: [...next.operations, operation],
    }
  }

  return next
}
