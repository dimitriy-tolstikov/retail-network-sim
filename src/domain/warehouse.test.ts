import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { stockLot } from './inventory'
import {
  chargeDailyWarehouseStorage,
  getWarehouseCapacityUnits,
  warehouseStorageFeeCents,
} from './warehouse'
import { milkProduct } from '@/test/fixtures'

describe('warehouse', () => {
  it('returns stage-based capacity', () => {
    expect(getWarehouseCapacityUnits('stall')).toBe(120)
    expect(getWarehouseCapacityUnits('shop')).toBeGreaterThan(120)
  })

  it('charges base storage fee when within capacity', () => {
    const state = createTestSimulation({
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк',
          stockLots: [stockLot(milkProduct.id, 10)],
        },
      ],
    })
    const fee = warehouseStorageFeeCents(state.stage, 10)
    const next = chargeDailyWarehouseStorage(state, {
      at: '2026-01-01T12:00:00.000Z',
      idFactory: () => 'id-1',
    })
    expect(next.companyCashCents).toBe(state.companyCashCents - fee)
    expect(next.operations.filter((op) => op.type === 'storage')).toHaveLength(1)
    expect(next.operations[0]).toMatchObject({ type: 'storage', overCapacity: false })
  })

  it('charges multiplied fee when over capacity', () => {
    const state = createTestSimulation({
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк',
          stockLots: [stockLot(milkProduct.id, 200)],
        },
      ],
    })
    const base = warehouseStorageFeeCents(state.stage, 10)
    const over = warehouseStorageFeeCents(state.stage, 200)
    expect(over).toBe(base * 3)
    const next = chargeDailyWarehouseStorage(state, {
      at: '2026-01-01T12:00:00.000Z',
      idFactory: () => 'id-1',
    })
    expect(next.companyCashCents).toBe(state.companyCashCents - over)
    expect(next.operations[0]).toMatchObject({ type: 'storage', overCapacity: true })
  })
})
