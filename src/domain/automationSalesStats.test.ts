import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import {
  SALES_ROLLING_MAX_DAYS,
  getAverageDailySales,
  recordDailySales,
} from './automationSalesStats'
import type { SimulationState } from './types'

const milkId = 'prod-milk'

function recordDays(quantities: number[]): SimulationState {
  let state = createTestSimulation()
  for (const quantity of quantities) {
    state = recordDailySales(state, [{ productId: milkId, quantity }])
  }
  return state
}

describe('recordDailySales', () => {
  it('keeps zero-sale days so the rolling history is a daily history', () => {
    const state = recordDays([10, 0])

    expect(state.salesRolling[milkId]).toEqual([10, 0])
    expect(getAverageDailySales(state, milkId, 2)).toBe(5)
  })

  it('caps the rolling history at the last 30 days', () => {
    const state = recordDays(Array.from({ length: SALES_ROLLING_MAX_DAYS + 5 }, (_, day) => day))

    const history = state.salesRolling[milkId]!
    expect(history).toHaveLength(SALES_ROLLING_MAX_DAYS)
    expect(history[0]).toBe(5)
    expect(history[history.length - 1]).toBe(SALES_ROLLING_MAX_DAYS + 4)
  })

  it('skips negative quantities but keeps zero entries', () => {
    const state = recordDays([3, -1, 0])

    expect(state.salesRolling[milkId]).toEqual([3, 0])
  })

  it('does not touch products that are absent from the daily list', () => {
    const start = createTestSimulation({ salesRolling: { 'prod-bread': [7] } })
    const next = recordDailySales(start, [{ productId: milkId, quantity: 2 }])

    expect(next.salesRolling['prod-bread']).toEqual([7])
    expect(next.salesRolling[milkId]).toEqual([2])
  })
})

describe('getAverageDailySales', () => {
  it('divides by the number of days in the window, including zero days', () => {
    const state = recordDays([10, 0, 0])

    expect(getAverageDailySales(state, milkId, 3)).toBeCloseTo(10 / 3)
    expect(getAverageDailySales(state, milkId, 2)).toBe(0)
  })

  it('returns 0 without history or a non-positive window', () => {
    const state = createTestSimulation()

    expect(getAverageDailySales(state, milkId, 7)).toBe(0)
    expect(getAverageDailySales(recordDays([5]), milkId, 0)).toBe(0)
  })
})
