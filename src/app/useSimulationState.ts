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

export type ImportJsonResult = { ok: true } | { ok: false; message: string }

export interface UseSimulationStateResult {
  state: SimulationState
  error: string | null
  clearError: () => void
  runDomainAction: (action: (current: SimulationState) => SimulationState) => void
  setStateDirect: (next: SimulationState) => void
  exportJson: () => string
  importJson: (json: string) => ImportJsonResult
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
  // Latest state, readable from event handlers. Reading it through a ref keeps
  // domain actions out of the setState updater, which StrictMode may call twice.
  const stateRef = useRef(state)
  // The state object currently known to be persisted. The save effect skips it,
  // so syncing memory with storage (another tab, trimmed save) cannot loop.
  const persistedStateRef = useRef(state)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const commitState = useCallback((next: SimulationState) => {
    stateRef.current = next
    setState(next)
  }, [])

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
        queueMicrotask(() => commitState(persisted))
      }
    } catch {
      queueMicrotask(() => setError(SAVE_ERROR_MESSAGE))
    }
  }, [state, commitState])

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
        commitState(next)
      } catch {
        setError(EXTERNAL_STATE_ERROR_MESSAGE)
      }
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [commitState])

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  const runDomainAction = useCallback(
    (action: (current: SimulationState) => SimulationState) => {
      try {
        const next = action(stateRef.current)
        setError(null)
        commitState(next)
      } catch (caught) {
        if (caught instanceof DomainError) {
          setError(caught.message)
          return
        }
        throw caught
      }
    },
    [commitState],
  )

  const setStateDirect = useCallback(
    (next: SimulationState) => {
      setError(null)
      commitState(next)
    },
    [commitState],
  )

  const exportJson = useCallback(() => exportStateJson(state), [state])

  const importJson = useCallback(
    (json: string): ImportJsonResult => {
      try {
        const next = importStateJson(json)
        setError(null)
        commitState(next)
        return { ok: true }
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : 'Не удалось импортировать JSON'
        setError(message)
        return { ok: false, message }
      }
    },
    [commitState],
  )

  const resetState = useCallback(() => {
    clearState()
    const next =
      initialState ?? createInitialState({ mapGenerationSeed: createRandomMapGenerationSeed() })
    // Storage was just cleared on purpose; remember the reset state so the save
    // effect does not immediately write it back.
    persistedStateRef.current = next
    setError(null)
    commitState(next)
  }, [initialState, commitState])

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
