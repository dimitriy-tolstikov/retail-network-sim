import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DomainError,
  createInitialState,
  createRandomMapGenerationSeed,
  type SimulationState,
} from '@/domain'
import { clearState, exportStateJson, importStateJson, loadState, saveState } from '@/storage'

export interface UseSimulationStateResult {
  state: SimulationState
  error: string | null
  clearError: () => void
  runDomainAction: (action: (current: SimulationState) => SimulationState) => void
  setStateDirect: (next: SimulationState) => void
  exportJson: () => string
  importJson: (json: string) => void
  resetState: () => void
}

function resolveInitialState(fallback?: SimulationState): SimulationState {
  return loadState() ?? fallback ?? createInitialState()
}

export function useSimulationState(initialState?: SimulationState): UseSimulationStateResult {
  const [state, setState] = useState<SimulationState>(() => resolveInitialState(initialState))
  const [error, setError] = useState<string | null>(null)
  const skipPersistRef = useRef(false)
  const hydratedRef = useRef(false)

  useEffect(() => {
    if (!hydratedRef.current) {
      hydratedRef.current = true
      return
    }

    if (skipPersistRef.current) {
      skipPersistRef.current = false
      return
    }

    try {
      saveState(state)
    } catch {
      queueMicrotask(() =>
        setError(
          'Не удалось сохранить состояние: localStorage переполнен. Экспортируйте JSON и сбросьте симуляцию.',
        ),
      )
    }
  }, [state])

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  const runDomainAction = useCallback((action: (current: SimulationState) => SimulationState) => {
    setState((current) => {
      try {
        const next = action(current)
        queueMicrotask(() => setError(null))
        return next
      } catch (caught) {
        if (caught instanceof DomainError) {
          queueMicrotask(() => setError(caught.message))
          return current
        }
        throw caught
      }
    })
  }, [])

  const setStateDirect = useCallback((next: SimulationState) => {
    setError(null)
    setState(next)
  }, [])

  const exportJson = useCallback(() => exportStateJson(state), [state])

  const importJson = useCallback((json: string) => {
    try {
      const next = importStateJson(json)
      setError(null)
      setState(next)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Не удалось импортировать JSON'
      setError(message)
    }
  }, [])

  const resetState = useCallback(() => {
    skipPersistRef.current = true
    clearState()
    setError(null)
    setState(
      initialState ?? createInitialState({ mapGenerationSeed: createRandomMapGenerationSeed() }),
    )
  }, [initialState])

  return {
    state,
    error,
    clearError,
    runDomainAction,
    setStateDirect,
    exportJson,
    importJson,
    resetState,
  }
}
