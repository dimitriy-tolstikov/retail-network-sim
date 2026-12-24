import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DomainError, MAX_OPERATIONS, placeOrder, type Operation } from '@/domain'
import { STORAGE_KEY, clearState, exportStateJson, loadState, saveState } from '@/storage'
import { createTestSimulation } from '@/test/fixtures'
import { useSimulationState, type ImportJsonResult } from './useSimulationState'

function dispatchStorageEvent(newValue: string | null, key: string = STORAGE_KEY) {
  window.dispatchEvent(new StorageEvent('storage', { key, newValue }))
}

function createRentOperations(count: number): Operation[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `op-${index}`,
    type: 'rent' as const,
    storeId: 'store-1',
    createdAt: '2024-01-01T00:00:00.000Z',
    amountCents: 100,
    description: 'Аренда',
  }))
}

describe('useSimulationState', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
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

  it('uses the preloaded state from the boot gate without writing it back', () => {
    saveState(createTestSimulation({ companyCashCents: 111 }))
    const preloaded = createTestSimulation({ companyCashCents: 222 })

    const { result } = renderHook(() => useSimulationState(undefined, preloaded))

    expect(result.current.state.companyCashCents).toBe(222)
    expect(loadState()?.companyCashCents).toBe(111)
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

  it('applies state saved by another tab without writing it back', async () => {
    const initial = createTestSimulation({ companyCashCents: 10_000 })
    const external = createTestSimulation({ companyCashCents: 777_777 })
    const externalJson = exportStateJson(external)

    const { result } = renderHook(() => useSimulationState(initial))
    localStorage.setItem(STORAGE_KEY, externalJson)
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem')

    act(() => {
      dispatchStorageEvent(externalJson)
    })

    await waitFor(() => {
      expect(result.current.state.companyCashCents).toBe(777_777)
    })
    expect(setItemSpy).not.toHaveBeenCalled()
    expect(localStorage.getItem(STORAGE_KEY)).toBe(externalJson)
    expect(result.current.error).toBeNull()
  })

  it('ignores a storage event when another tab clears the save', async () => {
    const initial = createTestSimulation({ companyCashCents: 10_000 })
    const { result } = renderHook(() => useSimulationState(initial))

    act(() => {
      dispatchStorageEvent(null)
    })

    expect(result.current.state.companyCashCents).toBe(10_000)
    expect(result.current.error).toBeNull()
  })

  it('keeps the current state and reports an error for a corrupted external save', async () => {
    const initial = createTestSimulation({ companyCashCents: 10_000 })
    const { result } = renderHook(() => useSimulationState(initial))
    const stateBefore = result.current.state

    act(() => {
      dispatchStorageEvent('{"version":5,"state":')
    })

    await waitFor(() => {
      expect(result.current.error).toMatch(/повреждены/i)
    })
    expect(result.current.state).toBe(stateBefore)
  })

  it('ignores storage events for other keys', () => {
    const initial = createTestSimulation({ companyCashCents: 10_000 })
    const externalJson = exportStateJson(createTestSimulation({ companyCashCents: 777_777 }))
    const { result } = renderHook(() => useSimulationState(initial))

    act(() => {
      dispatchStorageEvent(externalJson, 'some-other-key')
    })

    expect(result.current.state.companyCashCents).toBe(10_000)
  })

  it('adopts the trimmed state that was actually persisted, without a save loop', async () => {
    const initial = createTestSimulation()
    const { result } = renderHook(() => useSimulationState(initial))
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem')
    const hugeState = createTestSimulation({
      operations: createRentOperations(MAX_OPERATIONS + 10),
    })

    act(() => {
      result.current.setStateDirect(hugeState)
    })

    await waitFor(() => {
      expect(result.current.state.operations).toHaveLength(MAX_OPERATIONS)
    })
    expect(loadState()?.operations).toHaveLength(MAX_OPERATIONS)
    expect(setItemSpy).toHaveBeenCalledTimes(1)
  })

  it('shows a clear error when localStorage quota is exceeded', async () => {
    const initial = createTestSimulation()
    const { result } = renderHook(() => useSimulationState(initial))
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    })

    act(() => {
      result.current.setStateDirect({ ...initial, companyCashCents: 5_000 })
    })

    await waitFor(() => {
      expect(result.current.error).toContain('localStorage переполнен')
    })
  })

  it('runs a domain action exactly once under StrictMode', () => {
    const initial = createTestSimulation()
    const action = vi.fn((current) => current)
    const { result } = renderHook(() => useSimulationState(initial), {
      wrapper: StrictMode,
    })

    act(() => {
      result.current.runDomainAction(action)
    })

    expect(action).toHaveBeenCalledTimes(1)
  })

  it('reports a DomainError and keeps the current state', () => {
    const initial = createTestSimulation()
    const { result } = renderHook(() => useSimulationState(initial))

    act(() => {
      result.current.runDomainAction(() => {
        throw new DomainError('INSUFFICIENT_CASH', 'Недостаточно денег в кассе')
      })
    })

    expect(result.current.error).toBe('Недостаточно денег в кассе')
    expect(result.current.state).toBe(initial)
  })

  it('returns import results and keeps state on failure', () => {
    const { result } = renderHook(() => useSimulationState(createTestSimulation()))
    const imported = createTestSimulation({ companyCashCents: 555 })

    let success: ImportJsonResult | undefined
    act(() => {
      success = result.current.importJson(exportStateJson(imported))
    })

    expect(success).toEqual({ ok: true })
    expect(result.current.state.companyCashCents).toBe(555)
    expect(result.current.error).toBeNull()

    let failure: ImportJsonResult | undefined
    act(() => {
      failure = result.current.importJson('{broken')
    })

    expect(failure).toMatchObject({ ok: false })
    expect(result.current.state.companyCashCents).toBe(555)
    expect(result.current.error).toMatch(/JSON/i)
  })
})
