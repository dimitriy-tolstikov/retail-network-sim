import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { STORAGE_KEY, STORAGE_SCHEMA_VERSION } from './constants'
import {
  STORAGE_BACKUP_KEY,
  backupStateRaw,
  loadState,
  loadStateResult,
  saveState,
} from './persistence'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null
    },
    key(index: number) {
      return [...map.keys()][index] ?? null
    },
    removeItem(key: string) {
      map.delete(key)
    },
    setItem(key: string, value: string) {
      map.set(key, String(value))
    },
  }
}

describe('loadStateResult', () => {
  it('reports an empty storage without touching it', () => {
    const storage = createMemoryStorage()

    expect(loadStateResult(storage)).toEqual({ kind: 'empty' })
    expect(storage.length).toBe(0)
  })

  it('loads a valid save', () => {
    const storage = createMemoryStorage()
    const state = createTestSimulation({ companyCashCents: 123_400 })
    saveState(state, storage)

    expect(loadStateResult(storage)).toEqual({ kind: 'ok', state })
  })

  it('reports invalid JSON together with the raw payload', () => {
    const storage = createMemoryStorage()
    storage.setItem(STORAGE_KEY, '{not-json')

    const result = loadStateResult(storage)

    expect(result).toMatchObject({ kind: 'invalid', raw: '{not-json' })
    if (result.kind === 'invalid') {
      expect(result.reason).toMatch(/JSON/i)
    }
    // The original save is left untouched for the caller to back up.
    expect(storage.getItem(STORAGE_KEY)).toBe('{not-json')
  })

  it('reports a newer unsupported schema version as invalid', () => {
    const storage = createMemoryStorage()
    const raw = JSON.stringify({
      version: STORAGE_SCHEMA_VERSION + 1,
      savedAt: new Date().toISOString(),
      state: createTestSimulation(),
    })
    storage.setItem(STORAGE_KEY, raw)

    const result = loadStateResult(storage)

    expect(result).toMatchObject({ kind: 'invalid', raw })
    if (result.kind === 'invalid') {
      expect(result.reason).toMatch(/version/i)
    }
  })

  it('reports an envelope with an invalid state shape as invalid', () => {
    const storage = createMemoryStorage()
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_SCHEMA_VERSION,
        savedAt: new Date().toISOString(),
        state: { stage: 'warehouse' },
      }),
    )

    expect(loadStateResult(storage).kind).toBe('invalid')
  })
})

describe('loadState compatibility wrapper', () => {
  it('returns the state for a valid save', () => {
    const storage = createMemoryStorage()
    const state = createTestSimulation()
    saveState(state, storage)

    expect(loadState(storage)).toEqual(state)
  })

  it('still returns null for missing or invalid saves', () => {
    const storage = createMemoryStorage()
    expect(loadState(storage)).toBeNull()

    storage.setItem(STORAGE_KEY, '{broken')
    expect(loadState(storage)).toBeNull()
  })
})

describe('backupStateRaw', () => {
  it('copies the raw payload under the backup key without touching the original', () => {
    const storage = createMemoryStorage()
    storage.setItem(STORAGE_KEY, '{broken')

    backupStateRaw('{broken', storage)

    expect(storage.getItem(STORAGE_BACKUP_KEY)).toBe('{broken')
    expect(storage.getItem(STORAGE_KEY)).toBe('{broken')
  })
})
