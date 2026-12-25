import {
  type CashLedgerAccount,
  type Operation,
  type ProductId,
  type SimulationState,
  type StoreId,
} from './types'

export interface PeriodTotals {
  /** Net sale revenue after tax (money actually received). */
  revenueCents: number
  /** Gross sale revenue before tax (tag price × quantity). */
  grossRevenueCents: number
  /** Sales tax withheld: grossRevenueCents − revenueCents. */
  taxCents: number
  /** Money spent on purchase orders (cash leaves on order, not on delivery). Includes duty. */
  supplyCostCents: number
  /** Supply duty included in supplyCostCents (breakdown, not an extra expense). */
  dutyCents: number
  rentCents: number
  storageCents: number
  upgradeCents: number
  registerCents: number
  withdrawnCents: number
  saleCount: number
  orderCount: number
  supplyCount: number
}

export interface ProductPeriodTotals {
  productId: ProductId
  /** Units sold in the period (sale operations). */
  unitsSold: number
  /** Gross sale revenue before tax. */
  grossRevenueCents: number
  /** Net sale revenue after tax. */
  netRevenueCents: number
  /** Sales tax withheld: grossRevenueCents − netRevenueCents. */
  taxCents: number
  /** Money spent on purchase orders (includes duty). */
  orderCostCents: number
  /** Supply duty included in orderCostCents. */
  dutyCents: number
  /** Units ordered in the period. */
  orderUnits: number
}

export interface CashReconciliation {
  /**
   * True only when a cash ledger anchor exists. Legacy saves (and cash changed
   * outside the ledger) cannot be verified, so `ok` stays false for them.
   */
  verifiable: boolean
  openingCashCents: number
  /** Effects of operations dropped from history by pruning. */
  archivedEffectsCents: number
  /** Cash moved outside operations (debug grants), tracked in the ledger. */
  manualAdjustmentsCents: number
  /** Effects of the operations still saved in state.operations. */
  effectsCents: number
  expectedCashCents: number
  actualCashCents: number
  /** actual − expected; positive means cash is higher than the ledger explains. */
  differenceCents: number
  /** True only when verifiable and expected equals actual. */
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
  storeId?: StoreId,
): PeriodTotals {
  const totals: PeriodTotals = {
    revenueCents: 0,
    grossRevenueCents: 0,
    taxCents: 0,
    supplyCostCents: 0,
    dutyCents: 0,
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
    if (storeId !== undefined && op.storeId !== storeId) continue

    switch (op.type) {
      case 'sale': {
        const grossCents = op.unitPriceCents * op.quantity
        totals.revenueCents += op.totalRevenueCents
        totals.grossRevenueCents += grossCents
        totals.taxCents += op.taxCents ?? grossCents - op.totalRevenueCents
        totals.saleCount += 1
        break
      }
      case 'order':
        totals.supplyCostCents += op.totalCostCents
        totals.dutyCents += op.dutyCents ?? 0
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
      case 'credit':
      case 'debt_repay':
      case 'asset_sale':
        break
    }
  }

  return totals
}

/**
 * Per-SKU breakdown for a period/store. Only sale and order operations carry
 * product money; rent, withdrawals and other product-less operations are skipped.
 * Rows are sorted by net revenue, then order cost (both descending), then id.
 */
export function computeProductPeriodTotals(
  state: SimulationState,
  fromIso?: string,
  toIso?: string,
  storeId?: StoreId,
): ProductPeriodTotals[] {
  const byProduct = new Map<ProductId, ProductPeriodTotals>()

  const entryFor = (productId: ProductId): ProductPeriodTotals => {
    let entry = byProduct.get(productId)
    if (!entry) {
      entry = {
        productId,
        unitsSold: 0,
        grossRevenueCents: 0,
        netRevenueCents: 0,
        taxCents: 0,
        orderCostCents: 0,
        dutyCents: 0,
        orderUnits: 0,
      }
      byProduct.set(productId, entry)
    }
    return entry
  }

  for (const op of state.operations) {
    if (!isInPeriod(op.createdAt, fromIso, toIso)) continue
    if (storeId !== undefined && op.storeId !== storeId) continue

    if (op.type === 'sale') {
      const entry = entryFor(op.productId)
      const grossCents = op.unitPriceCents * op.quantity
      entry.unitsSold += op.quantity
      entry.grossRevenueCents += grossCents
      entry.netRevenueCents += op.totalRevenueCents
      entry.taxCents += op.taxCents ?? grossCents - op.totalRevenueCents
    } else if (op.type === 'order') {
      const entry = entryFor(op.productId)
      entry.orderCostCents += op.totalCostCents
      entry.dutyCents += op.dutyCents ?? 0
      entry.orderUnits += op.quantity
    }
  }

  return [...byProduct.values()].sort((a, b) => {
    if (b.netRevenueCents !== a.netRevenueCents) return b.netRevenueCents - a.netRevenueCents
    if (b.orderCostCents !== a.orderCostCents) return b.orderCostCents - a.orderCostCents
    return a.productId.localeCompare(b.productId)
  })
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
      return -(op.amountCents - (op.unpaidCents ?? 0))
    case 'upgrade':
    case 'register':
    case 'automation_unlock':
    case 'store_open':
    case 'debt_repay':
      return -op.amountCents
    case 'credit':
      return op.amountCents
    case 'asset_sale':
      return op.cashReceivedCents ?? op.amountCents
    case 'automation':
    case 'writeoff':
      return 0
  }
}

/** Owner-cash effect of a single operation: withdrawals move money to the owner. */
export function ownerCashEffect(op: Operation): number {
  return op.type === 'withdraw' ? op.amountCents : 0
}

function reconcileCash(
  account: CashLedgerAccount | undefined,
  operations: Operation[],
  effect: (op: Operation) => number,
  actualCashCents: number,
): CashReconciliation {
  const effectsCents = operations.reduce((sum, op) => sum + effect(op), 0)

  if (!account) {
    // No anchor: any "opening" would be derived from actual cash and could only
    // ever confirm itself, so report honestly that reconciliation is impossible.
    return {
      verifiable: false,
      openingCashCents: 0,
      archivedEffectsCents: 0,
      manualAdjustmentsCents: 0,
      effectsCents,
      expectedCashCents: effectsCents,
      actualCashCents,
      differenceCents: actualCashCents - effectsCents,
      ok: false,
    }
  }

  const archivedEffectsCents = account.archivedEffectCents
  const manualAdjustmentsCents = account.manualAdjustmentCents ?? 0
  const expectedCashCents =
    account.openingCents + archivedEffectsCents + manualAdjustmentsCents + effectsCents
  const differenceCents = actualCashCents - expectedCashCents

  return {
    verifiable: true,
    openingCashCents: account.openingCents,
    archivedEffectsCents,
    manualAdjustmentsCents,
    effectsCents,
    expectedCashCents,
    actualCashCents,
    differenceCents,
    ok: differenceCents === 0,
  }
}

/** Checks company cash against the ledger anchor and saved operation history. */
export function reconcileCompanyCash(state: SimulationState): CashReconciliation {
  return reconcileCash(
    state.cashLedger?.company,
    state.operations,
    companyCashEffect,
    state.companyCashCents,
  )
}

/** @deprecated Use reconcileCompanyCash — cash is shared across stores. */
export function reconcileStoreCash(state: SimulationState, _storeId: StoreId): CashReconciliation {
  return reconcileCompanyCash(state)
}

/** Checks owner cash against the ledger anchor and withdraw operations. */
export function reconcileOwnerCash(state: SimulationState): CashReconciliation {
  return reconcileCash(
    state.cashLedger?.owner,
    state.operations,
    ownerCashEffect,
    state.ownerCashCents,
  )
}
