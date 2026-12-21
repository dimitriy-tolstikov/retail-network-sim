import { describe, expect, it } from 'vitest'
import { MAX_OPERATIONS } from '@/domain/operationHistory'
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
    expect(STORAGE_SCHEMA_VERSION).toBe(4)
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

  it('returns a trimmed state when persisting more than MAX_OPERATIONS entries', () => {
    const storage = createMemoryStorage()
    const operations = Array.from({ length: MAX_OPERATIONS + 50 }, (_, index) => ({
      id: `op-${index}`,
      type: 'sale' as const,
      storeId: 'store-1',
      createdAt: `2026-01-01T00:00:${String(index % 60).padStart(2, '0')}.000Z`,
      productId: 'prod-milk',
      quantity: 1,
      unitPriceCents: 100,
      totalRevenueCents: 100,
    }))
    const state = createTestSimulation({ operations })

    const persisted = saveState(state, storage)

    expect(persisted.operations).toHaveLength(MAX_OPERATIONS)
    expect(loadState(storage)?.operations).toHaveLength(MAX_OPERATIONS)
  })

  it('retries with a smaller history when storage quota is exceeded', () => {
    const storage = createMemoryStorage()
    const originalSetItem = storage.setItem.bind(storage)
    storage.setItem = (key: string, value: string) => {
      if (value.length > 12_000) {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      }
      originalSetItem(key, value)
    }

    const operations = Array.from({ length: 800 }, (_, index) => ({
      id: `op-${index}`,
      type: 'sale' as const,
      storeId: 'store-1',
      createdAt: `2026-01-02T12:00:${String(index % 60).padStart(2, '0')}.000Z`,
      productId: 'prod-milk',
      quantity: 1,
      unitPriceCents: 100,
      totalRevenueCents: 100,
    }))
    const state = createTestSimulation({ operations })

    const persisted = saveState(state, storage)

    expect(persisted.operations.length).toBeLessThan(800)
    expect(loadState(storage)?.operations.length).toBe(persisted.operations.length)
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

  it('migrates legacy automation unlock ids on load', () => {
    const legacy = createTestSimulation({
      automationUnlocks: ['auto-core', 'auto-slot-3', 'stats-window-7', 'preview-dry'] as never[],
    })
    const storage = createMemoryStorage()
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_SCHEMA_VERSION,
        savedAt: new Date().toISOString(),
        state: { ...legacy, automationUnlocks: ['auto-core', 'auto-slot-5', 'stats-window-7'] },
      }),
    )

    const loaded = loadState(storage)
    expect(loaded?.automationUnlocks).toContain('onec-core')
    expect(loaded?.automationUnlocks).toContain('mem-rules-5')
    expect(loaded?.automationUnlocks).toContain('demand-analytics')
    expect(loaded?.automationUnlocks).not.toContain('auto-core')
  })

  it('migrates missing day, automationRules, and adaptation defaults', () => {
    const partial = {
      stage: 'stall',
      stores: [
        {
          id: 'store-1',
          name: 'Stall #1',
          cashCents: 10_000,
          stockLots: [],
        },
      ],
      catalog: [],
      ownerCashCents: 0,
      operations: [],
    }

    const imported = importStateJson(JSON.stringify(partial))
    expect(imported.companyCashCents).toBe(10_000)
    expect(imported.stores[0]).not.toHaveProperty('cashCents')
    expect(imported.day).toBe(1)
    expect(imported.automationRules).toEqual([])
    expect(imported.adaptation.demandMultipliers).toEqual({})
    expect(imported.adaptation.baselineDemand).toEqual({})
    expect(imported.adaptation.economy).toMatchObject({
      salesTaxRate: 0,
      supplyDutyRate: 0,
      demandSensitivity: 1,
      stageProgressFactor: 1,
      dailyInflationRate: 0.0002,
      targetMarginRate: 0.3,
    })
  })
})
