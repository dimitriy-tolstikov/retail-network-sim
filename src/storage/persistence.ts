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

/** Writes simulation state as a versioned JSON envelope. */
export function saveState(state: SimulationState, storage: Storage = getDefaultStorage()): void {
  const envelope = createEnvelope(state)
  storage.setItem(STORAGE_KEY, JSON.stringify(envelope))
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
    return parseStoredPayload(parsed)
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

  return parseStoredPayload(parsed)
}
