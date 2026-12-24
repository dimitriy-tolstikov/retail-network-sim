import { pruneOperations } from '@/domain/operationHistory'
import type { SimulationState } from '@/domain/types'
import { STORAGE_KEY, STORAGE_SCHEMA_VERSION } from './constants'
import type { StoredStateEnvelope } from './types'
import { parseStoredPayload } from './validate'

/** Backup key keeping the raw payload of a save that could not be loaded. */
export const STORAGE_BACKUP_KEY = 'retail-network-sim:state:backup'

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
 * Outcome of reading the saved envelope. `invalid` means a save exists but
 * cannot be used (corrupted JSON/shape or a newer schema), so callers can back
 * it up instead of silently treating the simulator as brand new.
 */
export type LoadStateResult =
  | { kind: 'empty' }
  | { kind: 'ok'; state: SimulationState }
  | { kind: 'invalid'; reason: string; raw: string }

/** Reads the saved envelope and explains why it could not be loaded. */
export function loadStateResult(storage: Storage = getDefaultStorage()): LoadStateResult {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) {
    return { kind: 'empty' }
  }

  try {
    const parsed: unknown = JSON.parse(raw)
    return { kind: 'ok', state: pruneOperations(parseStoredPayload(parsed)) }
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Не удалось прочитать сохранение'
    return { kind: 'invalid', reason, raw }
  }
}

/**
 * Loads and validates simulation state from storage.
 * Returns null if the key is missing or the payload is invalid.
 *
 * For a save that exists but is invalid, prefer {@link loadStateResult} so the
 * payload can be backed up instead of being lost.
 */
export function loadState(storage: Storage = getDefaultStorage()): SimulationState | null {
  const result = loadStateResult(storage)
  return result.kind === 'ok' ? result.state : null
}

/** Copies the raw payload of an unreadable save to the backup key. */
export function backupStateRaw(raw: string, storage: Storage = getDefaultStorage()): void {
  storage.setItem(STORAGE_BACKUP_KEY, raw)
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
