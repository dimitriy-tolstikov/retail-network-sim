import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DomainError,
  createInitialState,
  createRandomMapGenerationSeed,
  type SimulationState,
} from '@/domain'
import {
  STORAGE_KEY,
  clearState,
  exportStateJson,
  importStateJson,
  loadState,
  saveState,
} from '@/storage'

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

const SAVE_ERROR_MESSAGE =
  'Не удалось сохранить состояние: localStorage переполнен. Экспортируйте JSON и сбросьте симуляцию.'

const EXTERNAL_STATE_ERROR_MESSAGE =
  'Не удалось применить состояние из другой вкладки: сохранённые данные повреждены.'

function resolveInitialState(
  fallback?: SimulationState,
  preloaded?: SimulationState,
): SimulationState {
  // The boot gate already read storage and generated the city map: reuse its
  // result instead of parsing and generating everything a second time.
  return preloaded ?? loadState() ?? fallback ?? createInitialState()
}

export function useSimulationState(
  initialState?: SimulationState,
  preloadedState?: SimulationState,
): UseSimulationStateResult {
  const [state, setState] = useState<SimulationState>(() =>
    resolveInitialState(initialState, preloadedState),
  )
  const [error, setError] = useState<string | null>(null)
  // The state object currently known to be persisted. The save effect skips it,
  // so syncing memory with storage (another tab, trimmed save) cannot loop.
  const persistedStateRef = useRef(state)

  useEffect(() => {
    if (state === persistedStateRef.current) {
      return
    }

    try {
      const persisted = saveState(state)
      persistedStateRef.current = persisted
      if (persisted !== state) {
        // saveState may trim history to fit the quota: mirror what was actually
        // saved so a reload does not silently lose it.
        queueMicrotask(() => setState(persisted))
      }
    } catch {
      queueMicrotask(() => setError(SAVE_ERROR_MESSAGE))
    }
  }, [state])

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) {
        return
      }
      if (event.newValue === null) {
        // Another tab cleared the save. Keep the in-memory state: the user may
        // still be working here, and the next change will persist it again.
        return
      }

      try {
        const next = importStateJson(event.newValue)
        persistedStateRef.current = next
        setError(null)
        setState(next)
      } catch {
        setError(EXTERNAL_STATE_ERROR_MESSAGE)
      }
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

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
    clearState()
    const next =
      initialState ?? createInitialState({ mapGenerationSeed: createRandomMapGenerationSeed() })
    // Storage was just cleared on purpose; remember the reset state so the save
    // effect does not immediately write it back.
    persistedStateRef.current = next
    setError(null)
    setState(next)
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
