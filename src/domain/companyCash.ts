import { formatMoney } from './money'
import { DomainError, type SimulationState } from './types'

/** Adjusts company cash; rejects when a debit would overdraw the balance. */
export function adjustCompanyCash(
  state: SimulationState,
  deltaCents: number,
  insufficientMessage?: string,
): SimulationState {
  if (deltaCents < 0 && state.companyCashCents < -deltaCents) {
    throw new DomainError(
      'INSUFFICIENT_CASH',
      insufficientMessage ??
        `Недостаточно средств компании (требуется ${formatMoney(-deltaCents)}, доступно ${formatMoney(state.companyCashCents)})`,
    )
  }

  return { ...state, companyCashCents: state.companyCashCents + deltaCents }
}

/** Current liquid funds of the business (excluding owner withdrawals). */
export function companyCashCents(state: SimulationState): number {
  return state.companyCashCents
}
