import type { Operation, SimulationState } from './types'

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
 * Keeps the newest operations up to `maxOperations`, always retaining order ops
 * linked to pending deliveries.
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

  return operations.length === state.operations.length ? state : { ...state, operations }
}

export function countOperationsByType(operations: Operation[], type: Operation['type']): number {
  return operations.filter((op) => op.type === type).length
}
