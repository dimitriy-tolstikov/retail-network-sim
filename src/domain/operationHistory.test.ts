import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { pruneOperations } from './operationHistory'
import type { Operation, SaleOperation } from './types'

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
  }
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
})
