import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { placeOrder } from '@/domain'
import { STORAGE_KEY, clearState, loadState } from '@/storage'
import { createTestSimulation } from '@/test/fixtures'
import { useSimulationState } from './useSimulationState'

describe('useSimulationState', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('loads initial state when storage is empty', () => {
    const initial = createTestSimulation({
      companyCashCents: 10_000,
      stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
    })
    const { result } = renderHook(() => useSimulationState(initial))

    expect(result.current.state.stage).toBe('stall')
    expect(result.current.state.companyCashCents).toBe(10_000)
    expect(result.current.error).toBeNull()
  })

  it('saves state after a successful domain action', async () => {
    const initial = createTestSimulation({
      catalog: [{ id: 'prod-milk', name: 'Молоко', costCents: 80, priceCents: 120 }],
      companyCashCents: 10_000,
      stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
    })
    const { result } = renderHook(() => useSimulationState(initial))

    act(() => {
      result.current.runDomainAction((current) =>
        placeOrder(current, {
          storeId: 'store-1',
          productId: 'prod-milk',
          quantity: 2,
          at: '2024-01-01T00:00:00.000Z',
          operationId: 'op-1',
          orderId: 'pending-1',
        }),
      )
    })

    await waitFor(() => {
      expect(loadState()?.operations).toHaveLength(1)
    })
    expect(localStorage.getItem(STORAGE_KEY)).toContain('"type":"order"')
  })

  it('resetState regenerates city map when no fixed initialState is passed', () => {
    const { result } = renderHook(() => useSimulationState())
    const before = result.current.state.cityMap?.cells?.join('')

    act(() => {
      result.current.resetState()
    })

    const after = result.current.state.cityMap?.cells?.join('')
    expect(before).toBeDefined()
    expect(after).toBeDefined()
    expect(after).not.toEqual(before)
  })

  it('resetState clears storage and restores initial state', async () => {
    const initial = createTestSimulation({
      catalog: [{ id: 'prod-milk', name: 'Молоко', costCents: 80, priceCents: 120 }],
      companyCashCents: 10_000,
      stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
    })
    const { result } = renderHook(() => useSimulationState(initial))

    act(() => {
      result.current.runDomainAction((current) =>
        placeOrder(current, {
          storeId: 'store-1',
          productId: 'prod-milk',
          quantity: 2,
          at: '2024-01-01T00:00:00.000Z',
          operationId: 'op-1',
          orderId: 'pending-1',
        }),
      )
    })

    await waitFor(() => {
      expect(loadState()).not.toBeNull()
    })

    act(() => {
      result.current.resetState()
    })

    expect(result.current.state.operations).toHaveLength(0)
    expect(result.current.state.companyCashCents).toBe(10_000)
    expect(loadState()).toBeNull()
    clearState()
  })
})
