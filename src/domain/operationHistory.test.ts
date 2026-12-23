import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { pruneOperations } from './operationHistory'
import { reconcileCompanyCash, reconcileOwnerCash } from './totals'
import type { Operation, SaleOperation, WithdrawOperation } from './types'

function saleOp(id: string, at: string): SaleOperation {
  return {
    id,
    type: 'sale',
    storeId: 'store-1',
    createdAt: at,
    productId: 'prod-milk',
    quantity: 1,
    unitPriceCents: 100,
    totalRevenueCents: 100,
    taxCents: 0,
  }
}

function withdrawOp(id: string, at: string, amountCents: number): WithdrawOperation {
  return { id, type: 'withdraw', storeId: 'store-1', createdAt: at, amountCents }
}

function buildOps(count: number): Operation[] {
  return Array.from({ length: count }, (_, index) =>
    saleOp(`op-${index}`, `2026-01-01T00:00:${String(index).padStart(2, '0')}.000Z`),
  )
}

describe('pruneOperations', () => {
  it('returns the same state when under the limit', () => {
    const state = createTestSimulation({ operations: buildOps(3) })
    expect(pruneOperations(state, 10)).toBe(state)
  })

  it('drops the oldest operations and keeps the newest tail', () => {
    const state = createTestSimulation({ operations: buildOps(8) })
    const next = pruneOperations(state, 5)

    expect(next.operations).toHaveLength(5)
    expect(next.operations.map((op) => op.id)).toEqual(['op-3', 'op-4', 'op-5', 'op-6', 'op-7'])
  })

  it('always keeps order ops for pending deliveries even when they are old', () => {
    const state = createTestSimulation({
      operations: [
        {
          id: 'order-old',
          type: 'order',
          storeId: 'store-1',
          createdAt: '2026-01-01T00:00:00.000Z',
          productId: 'prod-milk',
          quantity: 2,
          unitCostCents: 50,
          totalCostCents: 100,
          pendingOrderId: 'pending-1',
        },
        ...buildOps(6),
      ],
      pendingOrders: [
        {
          id: 'pending-1',
          storeId: 'store-1',
          productId: 'prod-milk',
          quantity: 2,
          unitCostCents: 50,
          totalCostCents: 100,
          placedOnDay: 1,
          arriveOnDay: 3,
        },
      ],
    })

    const next = pruneOperations(state, 4)

    expect(next.operations.some((op) => op.id === 'order-old')).toBe(true)
    expect(next.operations.at(-1)?.id).toBe('op-5')
    expect(next.operations).toHaveLength(4)
  })

  it('archives cash effects of dropped operations in the ledger', () => {
    const state = createTestSimulation({
      companyCashCents: 10_700,
      ownerCashCents: 100,
      operations: [withdrawOp('op-w', '2026-01-01T00:00:00.000Z', 100), ...buildOps(8)],
      cashLedger: {
        company: { openingCents: 10_000, archivedEffectCents: 0 },
        owner: { openingCents: 0, archivedEffectCents: 0 },
      },
    })

    const next = pruneOperations(state, 5)

    // Dropped: withdraw (-100 company, +100 owner) and 3 sales (+300 company).
    expect(next.cashLedger).toEqual({
      company: { openingCents: 10_000, archivedEffectCents: 200 },
      owner: { openingCents: 0, archivedEffectCents: 100 },
    })
    expect(reconcileCompanyCash(next).ok).toBe(true)
    expect(reconcileOwnerCash(next).ok).toBe(true)
  })

  it('does not invent a ledger for legacy state without an anchor', () => {
    const state = createTestSimulation({ operations: buildOps(8) })

    const next = pruneOperations(state, 5)

    expect(next.operations).toHaveLength(5)
    expect(next.cashLedger).toBeUndefined()
  })
})
