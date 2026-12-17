import { pruneOperations } from '@/domain/operationHistory'
import type { SimulationState } from '@/domain/types'
import { STORAGE_KEY, STORAGE_SCHEMA_VERSION } from './constants'
import type { StoredStateEnvelope } from './types'
import { parseStoredPayload } from './validate'

function getDefaultStorage(): Storage {
  if (typeof globalThis.localStorage === 'undefined') {
    throw new Error('localStorage is not available')
  }
  return globalThis.localStorage
}

function createEnvelope(state: SimulationState): StoredStateEnvelope {
  return {
    version: STORAGE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    state,
  }
}

function isStorageQuotaError(error: unknown): boolean {
  return error instanceof DOMException && (error.name === 'QuotaExceededError' || error.code === 22)
}

/**
 * Writes simulation state as a versioned JSON envelope.
 * Returns the state actually persisted (may be trimmed when history or quota limits apply).
 */
export function saveState(
  state: SimulationState,
  storage: Storage = getDefaultStorage(),
): SimulationState {
  let toSave = pruneOperations(state)

  while (true) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(createEnvelope(toSave)))
      return toSave
    } catch (error) {
      if (!isStorageQuotaError(error) || toSave.operations.length <= 32) {
        throw error
      }
      const nextLimit = Math.max(32, Math.floor(toSave.operations.length * 0.6))
      toSave = pruneOperations(toSave, nextLimit)
    }
  }
}

/**
 * Loads and validates simulation state from storage.
 * Returns null if the key is missing or the payload is invalid.
 */
export function loadState(storage: Storage = getDefaultStorage()): SimulationState | null {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) {
    return null
  }

  try {
    const parsed: unknown = JSON.parse(raw)
    return pruneOperations(parseStoredPayload(parsed))
  } catch {
    return null
  }
}

/** Removes the persisted simulation envelope. */
export function clearState(storage: Storage = getDefaultStorage()): void {
  storage.removeItem(STORAGE_KEY)
}

/** Builds a pretty-printed JSON envelope string (does not touch Storage). */
export function exportStateJson(state: SimulationState): string {
  return JSON.stringify(createEnvelope(state), null, 2)
}

/**
 * Parses an envelope or raw SimulationState JSON string.
 * Throws Error with a clear message on bad JSON or invalid shape.
 */
export function importStateJson(json: string): SimulationState {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('Invalid JSON: could not parse simulation state')
  }

  const state = parseStoredPayload(parsed)
  return pruneOperations(state)
}
