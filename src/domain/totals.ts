import { type Operation, type SimulationState, type StoreId } from './types'

export interface PeriodTotals {
  revenueCents: number
  /** Money spent on purchase orders (cash leaves on order, not on delivery). */
  supplyCostCents: number
  rentCents: number
  storageCents: number
  upgradeCents: number
  registerCents: number
  withdrawnCents: number
  saleCount: number
  orderCount: number
  supplyCount: number
}

export interface CashReconciliation {
  openingCashCents: number
  effectsCents: number
  expectedCashCents: number
  actualCashCents: number
  ok: boolean
}

function isInPeriod(createdAt: string, fromIso?: string, toIso?: string): boolean {
  if (fromIso !== undefined && createdAt < fromIso) return false
  if (toIso !== undefined && createdAt > toIso) return false
  return true
}

export function computePeriodTotals(
  state: SimulationState,
  fromIso?: string,
  toIso?: string,
): PeriodTotals {
  const totals: PeriodTotals = {
    revenueCents: 0,
    supplyCostCents: 0,
    rentCents: 0,
    storageCents: 0,
    upgradeCents: 0,
    registerCents: 0,
    withdrawnCents: 0,
    saleCount: 0,
    orderCount: 0,
    supplyCount: 0,
  }

  for (const op of state.operations) {
    if (!isInPeriod(op.createdAt, fromIso, toIso)) continue

    switch (op.type) {
      case 'sale':
        totals.revenueCents += op.totalRevenueCents
        totals.saleCount += 1
        break
      case 'order':
        totals.supplyCostCents += op.totalCostCents
        totals.orderCount += 1
        break
      case 'supply':
        totals.supplyCount += 1
        break
      case 'rent':
        totals.rentCents += op.amountCents
        break
      case 'storage':
        totals.storageCents += op.amountCents
        break
      case 'upgrade':
        totals.upgradeCents += op.amountCents
        break
      case 'register':
        totals.registerCents += op.amountCents
        break
      case 'store_open':
        totals.upgradeCents += op.amountCents
        break
      case 'withdraw':
        totals.withdrawnCents += op.amountCents
        break
      case 'automation_unlock':
        totals.upgradeCents += op.amountCents
        break
      case 'automation':
        break
    }
  }

  return totals
}

/** Company-cash effect of a single operation (delivery/supply = 0; paid on order). */
export function companyCashEffect(op: Operation): number {
  switch (op.type) {
    case 'order':
      return -op.totalCostCents
    case 'supply':
      return 0
    case 'sale':
      return op.totalRevenueCents
    case 'withdraw':
      return -op.amountCents
    case 'rent':
    case 'storage':
    case 'upgrade':
    case 'register':
    case 'automation_unlock':
    case 'store_open':
      return -op.amountCents
    case 'automation':
    case 'writeoff':
      return 0
  }
}

/**
 * MVP reconciliation: opening = actual − Σ(effects of company ops).
 * Therefore expected = opening + effects always equals actual (ok is always true).
 */
export function reconcileCompanyCash(state: SimulationState): CashReconciliation {
  const effectsCents = state.operations.reduce((sum, op) => sum + companyCashEffect(op), 0)

  const actualCashCents = state.companyCashCents
  const openingCashCents = actualCashCents - effectsCents
  const expectedCashCents = openingCashCents + effectsCents

  return {
    openingCashCents,
    effectsCents,
    expectedCashCents,
    actualCashCents,
    ok: expectedCashCents === actualCashCents,
  }
}

/** @deprecated Use reconcileCompanyCash — cash is shared across stores. */
export function reconcileStoreCash(state: SimulationState, _storeId: StoreId): CashReconciliation {
  return reconcileCompanyCash(state)
}

/**
 * MVP reconciliation for owner cash: opening = actual − Σ(withdraw amounts).
 * Owner effects are +amountCents per withdraw (money moved to owner).
 */
export function reconcileOwnerCash(state: SimulationState): CashReconciliation {
  const effectsCents = state.operations.reduce((sum, op) => {
    if (op.type === 'withdraw') return sum + op.amountCents
    return sum
  }, 0)

  const actualCashCents = state.ownerCashCents
  const openingCashCents = actualCashCents - effectsCents
  const expectedCashCents = openingCashCents + effectsCents

  return {
    openingCashCents,
    effectsCents,
    expectedCashCents,
    actualCashCents,
    ok: expectedCashCents === actualCashCents,
  }
}
