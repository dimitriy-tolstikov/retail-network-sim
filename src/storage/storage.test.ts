import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import {
  STORAGE_KEY,
  STORAGE_SCHEMA_VERSION,
  clearState,
  exportStateJson,
  importStateJson,
  loadState,
  saveState,
} from './index'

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

describe('storage constants', () => {
  it('exposes schema version and storage key', () => {
    expect(STORAGE_SCHEMA_VERSION).toBe(2)
    expect(STORAGE_KEY).toBe('retail-network-sim:state')
  })
})

describe('saveState / loadState', () => {
  it('roundtrips simulation state through an in-memory Storage', () => {
    const storage = createMemoryStorage()
    const state = createTestSimulation({
      day: 3,
      ownerCashCents: 500,
      stage: 'shop',
    })

    saveState(state, storage)

    const loaded = loadState(storage)
    expect(loaded).toEqual(state)

    const raw = storage.getItem(STORAGE_KEY)
    expect(raw).not.toBeNull()
    const envelope = JSON.parse(raw!) as {
      version: number
      savedAt: string
      state: unknown
    }
    expect(envelope.version).toBe(STORAGE_SCHEMA_VERSION)
    expect(typeof envelope.savedAt).toBe('string')
    expect(Number.isNaN(Date.parse(envelope.savedAt))).toBe(false)
    expect(envelope.state).toEqual(state)
  })

  it('returns null when the storage key is missing', () => {
    const storage = createMemoryStorage()
    expect(loadState(storage)).toBeNull()
  })

  it('returns null when stored JSON is invalid', () => {
    const storage = createMemoryStorage()
    storage.setItem(STORAGE_KEY, '{not-json')
    expect(loadState(storage)).toBeNull()
  })

  it('returns null when stored payload shape is invalid', () => {
    const storage = createMemoryStorage()
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_SCHEMA_VERSION,
        savedAt: new Date().toISOString(),
        state: { stage: 'warehouse' },
      }),
    )
    expect(loadState(storage)).toBeNull()
  })
})

describe('clearState', () => {
  it('removes the saved envelope from storage', () => {
    const storage = createMemoryStorage()
    saveState(createTestSimulation(), storage)
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull()

    clearState(storage)

    expect(storage.getItem(STORAGE_KEY)).toBeNull()
    expect(loadState(storage)).toBeNull()
  })
})

describe('exportStateJson / importStateJson', () => {
  it('exports a pretty JSON envelope and imports it back', () => {
    const state = createTestSimulation({ day: 2, ownerCashCents: 250 })

    const json = exportStateJson(state)
    expect(json).toContain('\n')
    expect(json).toContain('"version"')

    const parsed = JSON.parse(json) as {
      version: number
      savedAt: string
      state: unknown
    }
    expect(parsed.version).toBe(STORAGE_SCHEMA_VERSION)
    expect(typeof parsed.savedAt).toBe('string')
    expect(parsed.state).toEqual(state)

    expect(importStateJson(json)).toEqual(state)
  })

  it('imports a raw SimulationState without an envelope', () => {
    const state = createTestSimulation({ stage: 'network' })
    expect(importStateJson(JSON.stringify(state))).toEqual(state)
  })

  it('throws a clear Error for invalid JSON', () => {
    expect(() => importStateJson('{broken')).toThrow(Error)
    expect(() => importStateJson('{broken')).toThrow(/invalid json/i)
  })

  it('throws a clear Error for invalid shape', () => {
    expect(() => importStateJson(JSON.stringify({ foo: 1 }))).toThrow(Error)
    expect(() => importStateJson(JSON.stringify({ foo: 1 }))).toThrow(/invalid/i)
  })

  it('migrates missing day, automationRules, and adaptation defaults', () => {
    const partial = {
      stage: 'stall',
      stores: [
        {
          id: 'store-1',
          name: 'Stall #1',
          cashCents: 10_000,
          stock: [],
        },
      ],
      catalog: [],
      ownerCashCents: 0,
      operations: [],
    }

    const imported = importStateJson(JSON.stringify(partial))
    expect(imported.day).toBe(1)
    expect(imported.automationRules).toEqual([])
    expect(imported.adaptation).toEqual({
      demandMultipliers: {},
      baselineDemand: {},
    })
  })
})
