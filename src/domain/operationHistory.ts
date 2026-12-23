import { companyCashEffect, ownerCashEffect } from './totals'
import type { CashLedger, Operation, SimulationState } from './types'

/**
 * Upper bound on persisted operations. Each simulated sale day creates one op per
 * store × SKU; without a cap localStorage quota is exceeded after long simulations.
 */
export const MAX_OPERATIONS = 4_000

function protectedOrderOperationIds(state: SimulationState): Set<string> {
  const pendingIds = new Set(state.pendingOrders.map((order) => order.id))
  const ids = new Set<string>()
  for (const op of state.operations) {
    if (op.type === 'order' && pendingIds.has(op.pendingOrderId)) {
      ids.add(op.id)
    }
  }
  return ids
}

/**
 * Folds cash effects of dropped operations into the ledger anchor so
 * reconciliation keeps covering the whole history. A state without a ledger
 * (legacy save) stays without one: inventing an anchor from actual cash would
 * only ever confirm itself.
 */
function archiveDroppedEffects(ledger: CashLedger, dropped: Operation[]): CashLedger {
  if (dropped.length === 0) return ledger

  let companyEffectCents = 0
  let ownerEffectCents = 0
  for (const op of dropped) {
    companyEffectCents += companyCashEffect(op)
    ownerEffectCents += ownerCashEffect(op)
  }

  return {
    company: {
      ...ledger.company,
      archivedEffectCents: ledger.company.archivedEffectCents + companyEffectCents,
    },
    owner: {
      ...ledger.owner,
      archivedEffectCents: ledger.owner.archivedEffectCents + ownerEffectCents,
    },
  }
}

/**
 * Keeps the newest operations up to `maxOperations`, always retaining order ops
 * linked to pending deliveries. Effects of dropped operations move to cashLedger.
 */
export function pruneOperations(
  state: SimulationState,
  maxOperations: number = MAX_OPERATIONS,
): SimulationState {
  if (!Number.isFinite(maxOperations) || maxOperations < 0) {
    throw new Error('maxOperations must be a non-negative finite number')
  }

  if (state.operations.length <= maxOperations) {
    return state
  }

  const protectedIds = protectedOrderOperationIds(state)
  const protectedOps = state.operations.filter((op) => protectedIds.has(op.id))
  const removable = state.operations.filter((op) => !protectedIds.has(op.id))

  const tailBudget = Math.max(0, maxOperations - protectedOps.length)
  const tailIds = new Set(removable.slice(-tailBudget).map((op) => op.id))

  const operations = state.operations.filter((op) => protectedIds.has(op.id) || tailIds.has(op.id))

  if (operations.length === state.operations.length) {
    return state
  }

  const keptIds = new Set(operations.map((op) => op.id))
  const dropped = state.operations.filter((op) => !keptIds.has(op.id))
  const cashLedger = state.cashLedger ? archiveDroppedEffects(state.cashLedger, dropped) : undefined

  return {
    ...state,
    operations,
    ...(cashLedger ? { cashLedger } : {}),
  }
}

export function countOperationsByType(operations: Operation[], type: Operation['type']): number {
  return operations.filter((op) => op.type === type).length
}
