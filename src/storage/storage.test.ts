import { describe, expect, it } from 'vitest'
import { reconcileCompanyCash, reconcileOwnerCash } from '@/domain'
import { MAX_OPERATIONS } from '@/domain/operationHistory'
import type { Operation } from '@/domain/types'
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
import { parseSimulationState } from './validate'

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
    expect(STORAGE_SCHEMA_VERSION).toBe(5)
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

  it('preserves reconciliation when history is trimmed on save', () => {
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
      taxCents: 0,
    }))
    const state = createTestSimulation({
      operations,
      companyCashCents: 10_000_000 + operations.length * 100,
      cashLedger: {
        company: { openingCents: 10_000_000, archivedEffectCents: 0 },
        owner: { openingCents: 0, archivedEffectCents: 0 },
      },
    })

    saveState(state, storage)
    const loaded = loadState(storage)

    expect(loaded?.operations).toHaveLength(MAX_OPERATIONS)
    // 50 dropped sale ops × 100 cents are folded into the anchor.
    expect(loaded?.cashLedger?.company.archivedEffectCents).toBe(5_000)
    expect(reconcileCompanyCash(loaded!).ok).toBe(true)
    expect(reconcileOwnerCash(loaded!).ok).toBe(true)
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

  it('roundtrips the cash ledger through storage', () => {
    const storage = createMemoryStorage()
    const state = createTestSimulation({
      cashLedger: {
        company: { openingCents: 10_000_000, archivedEffectCents: -500 },
        owner: { openingCents: 0, archivedEffectCents: 250 },
      },
    })

    saveState(state, storage)

    expect(loadState(storage)?.cashLedger).toEqual(state.cashLedger)
  })

  it('imports v4 envelopes that have no cash ledger', () => {
    const legacy = createTestSimulation({ day: 4 })
    const json = JSON.stringify({
      version: 4,
      savedAt: '2026-01-01T00:00:00.000Z',
      state: legacy,
    })

    const imported = importStateJson(json)

    expect(imported.day).toBe(4)
    expect(imported.cashLedger).toBeUndefined()
  })

  it('normalizes legacy sale tax and order duty fields on import', () => {
    const state = createTestSimulation({
      operations: [
        {
          id: 'op-sale',
          type: 'sale',
          storeId: 'store-1',
          createdAt: '2026-01-01T10:00:00.000Z',
          productId: 'prod-milk',
          quantity: 2,
          unitPriceCents: 500,
          totalRevenueCents: 800,
        },
        {
          id: 'op-order',
          type: 'order',
          storeId: 'store-1',
          createdAt: '2026-01-01T11:00:00.000Z',
          productId: 'prod-milk',
          quantity: 1,
          unitCostCents: 300,
          totalCostCents: 300,
          pendingOrderId: 'pending-1',
        },
      ],
    })

    const imported = importStateJson(JSON.stringify(state))

    expect(imported.operations[0]).toMatchObject({ taxCents: 200 })
    expect(imported.operations[1]).toMatchObject({ dutyCents: 0 })
  })

  it('rejects a malformed cash ledger with a clear error', () => {
    const state = {
      ...createTestSimulation(),
      cashLedger: { company: { openingCents: 'oops' } },
    }

    expect(() => importStateJson(JSON.stringify(state))).toThrow(/cashLedger/i)
  })
})

const CREATED_AT = '2026-01-01T00:00:00.000Z'

function stateWithCatalogItem(patch: Record<string, unknown>): unknown {
  const state = createTestSimulation()
  return { ...state, catalog: [{ ...state.catalog[0]!, ...patch }] }
}

function stateWithOperation(patch: Record<string, unknown>): unknown {
  const state = createTestSimulation()
  return {
    ...state,
    operations: [
      {
        id: 'op-1',
        type: 'sale',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        productId: 'prod-milk',
        quantity: 2,
        unitPriceCents: 500,
        totalRevenueCents: 800,
        ...patch,
      },
    ],
  }
}

function stateWithPendingOrder(patch: Record<string, unknown>): unknown {
  const state = createTestSimulation()
  return {
    ...state,
    pendingOrders: [
      {
        id: 'pending-1',
        storeId: 'store-1',
        productId: 'prod-milk',
        quantity: 2,
        unitCostCents: 100,
        totalCostCents: 200,
        placedOnDay: 1,
        arriveOnDay: 2,
        ...patch,
      },
    ],
  }
}

function stateWithCityMap(patch: Record<string, unknown>): unknown {
  const state = createTestSimulation()
  return { ...state, cityMap: { ...(state.cityMap ?? {}), ...patch } }
}

function stateWithAdaptation(patch: Record<string, unknown>): unknown {
  const state = createTestSimulation()
  return { ...state, adaptation: { ...state.adaptation, ...patch } }
}

function stateWithAutomationBudget(value: unknown): unknown {
  const state = createTestSimulation()
  return { ...state, automationBudget: value }
}

describe('deep import validation', () => {
  it('loads a valid legacy v2 save with per-store cash', () => {
    const storage = createMemoryStorage()
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 2,
        savedAt: CREATED_AT,
        state: {
          stage: 'stall',
          stores: [
            {
              id: 'store-1',
              name: 'Ларёк №1',
              cashCents: 5_000,
              stock: [{ productId: 'prod-milk', quantity: 3 }],
            },
          ],
          catalog: [{ id: 'prod-milk', name: 'Молоко', costCents: 7_000, priceCents: 10_000 }],
          ownerCashCents: 100,
          operations: [
            {
              id: 'op-legacy-sale',
              type: 'sale',
              storeId: 'store-1',
              createdAt: CREATED_AT,
              productId: 'prod-milk',
              quantity: 2,
              unitPriceCents: 500,
              totalRevenueCents: 800,
            },
          ],
        },
      }),
    )

    const loaded = loadState(storage)

    expect(loaded).not.toBeNull()
    expect(loaded?.companyCashCents).toBe(5_000)
    expect(loaded?.catalog[0]).toMatchObject({ id: 'prod-milk', costCents: 7_000 })
    expect(loaded?.operations[0]).toMatchObject({ id: 'op-legacy-sale', taxCents: 200 })
    expect(loaded?.pendingOrders).toEqual([])
    expect(loaded?.salesRolling).toEqual({})
    expect(loaded?.cityMap?.cells?.length).toBeGreaterThan(0)
  })

  const catalogCases: Array<[string, Record<string, unknown>]> = [
    ['a missing id', { id: undefined }],
    ['a missing name', { name: undefined }],
    ['a non-finite cost', { costCents: Number.NaN }],
    ['an infinite price', { priceCents: Number.POSITIVE_INFINITY }],
    ['a zero cost', { costCents: 0 }],
    ['a negative price', { priceCents: -1 }],
    ['a zero shelf life', { shelfLifeDays: 0 }],
    ['a non-finite shelf life', { shelfLifeDays: Number.NaN }],
  ]

  it.each(catalogCases)('rejects a catalog item with %s', (_label, patch) => {
    expect(() => parseSimulationState(stateWithCatalogItem(patch))).toThrow(/catalog/i)
  })

  const operationCases: Array<[string, Record<string, unknown>]> = [
    ['an unknown type', { type: 'teleport' }],
    ['a missing id', { id: undefined }],
    ['a missing store', { storeId: undefined }],
    ['a missing timestamp', { createdAt: undefined }],
    ['a non-finite quantity', { quantity: Number.NaN }],
    ['a non-finite amount', { totalRevenueCents: Number.POSITIVE_INFINITY }],
    ['a negative amount', { totalRevenueCents: -100 }],
  ]

  it.each(operationCases)('rejects an operation with %s', (_label, patch) => {
    expect(() => parseSimulationState(stateWithOperation(patch))).toThrow(/operation/i)
  })

  it('names the unknown operation type in the error', () => {
    expect(() => parseSimulationState(stateWithOperation({ type: 'teleport' }))).toThrow(/teleport/)
  })

  it('rejects an order operation without pendingOrderId', () => {
    const broken = {
      ...createTestSimulation(),
      operations: [
        {
          id: 'op-order',
          type: 'order',
          storeId: 'store-1',
          createdAt: CREATED_AT,
          productId: 'prod-milk',
          quantity: 1,
          unitCostCents: 100,
          totalCostCents: 100,
        },
      ],
    }

    expect(() => parseSimulationState(broken)).toThrow(/pendingOrderId/i)
  })

  it('accepts one valid operation of every known type', () => {
    const operations: Operation[] = [
      {
        id: 'op-order',
        type: 'order',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        productId: 'prod-milk',
        quantity: 1,
        unitCostCents: 100,
        totalCostCents: 100,
        pendingOrderId: 'pending-1',
      },
      {
        id: 'op-supply',
        type: 'supply',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        productId: 'prod-milk',
        quantity: 1,
        unitCostCents: 100,
        totalCostCents: 100,
      },
      {
        id: 'op-sale',
        type: 'sale',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        productId: 'prod-milk',
        quantity: 1,
        unitPriceCents: 200,
        totalRevenueCents: 180,
      },
      {
        id: 'op-withdraw',
        type: 'withdraw',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        amountCents: 50,
      },
      {
        id: 'op-automation',
        type: 'automation',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        ruleId: 'rule-1',
        description: 'Автозаказ',
      },
      {
        id: 'op-unlock',
        type: 'automation_unlock',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        unlockId: 'onec-core',
        amountCents: 100,
        description: 'Покупка автоматизации',
      },
      {
        id: 'op-rent',
        type: 'rent',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        amountCents: 100,
        description: 'Аренда',
      },
      {
        id: 'op-storage',
        type: 'storage',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        amountCents: 100,
        description: 'Склад',
        overCapacity: false,
        stockUnits: 10,
        capacityUnits: 100,
      },
      {
        id: 'op-writeoff',
        type: 'writeoff',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        productId: 'prod-milk',
        quantity: 1,
        description: 'Списание',
      },
      {
        id: 'op-upgrade',
        type: 'upgrade',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        amountCents: 100,
        fromStage: 'stall',
        toStage: 'shop',
        description: 'Апгрейд',
      },
      {
        id: 'op-register',
        type: 'register',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        amountCents: 100,
        description: 'Касса',
      },
      {
        id: 'op-store-open',
        type: 'store_open',
        storeId: 'store-1',
        createdAt: CREATED_AT,
        amountCents: 100,
        description: 'Открытие',
        position: { x: 1, y: 2 },
      },
    ]

    const imported = importStateJson(JSON.stringify(createTestSimulation({ operations })))

    expect(imported.operations.map((op) => op.type)).toEqual(operations.map((op) => op.type))
  })

  it('rejects a supply operation with a non-finite total cost', () => {
    const broken = {
      ...createTestSimulation(),
      operations: [
        {
          id: 'op-supply',
          type: 'supply',
          storeId: 'store-1',
          createdAt: CREATED_AT,
          productId: 'prod-milk',
          quantity: 1,
          unitCostCents: 100,
          totalCostCents: Number.NaN,
        },
      ],
    }

    expect(() => parseSimulationState(broken)).toThrow(/totalCostCents/i)
  })

  const pendingOrderCases: Array<[string, Record<string, unknown>]> = [
    ['a missing id', { id: undefined }],
    ['a missing store', { storeId: undefined }],
    ['a missing product', { productId: undefined }],
    ['a zero quantity', { quantity: 0 }],
    ['a fractional quantity', { quantity: 1.5 }],
    ['a negative quantity', { quantity: -2 }],
    ['a non-finite unit cost', { unitCostCents: Number.NaN }],
    ['an infinite total cost', { totalCostCents: Number.POSITIVE_INFINITY }],
    ['a fractional placement day', { placedOnDay: 1.5 }],
    ['a non-finite arrival day', { arriveOnDay: Number.NaN }],
  ]

  it.each(pendingOrderCases)('rejects a pending order with %s', (_label, patch) => {
    expect(() => parseSimulationState(stateWithPendingOrder(patch))).toThrow(/pendingOrders/i)
  })

  it('rejects pendingOrders that is not an array', () => {
    expect(() => parseSimulationState({ ...createTestSimulation(), pendingOrders: {} })).toThrow(
      /pendingOrders/i,
    )
  })

  const cityMapCases: Array<[string, Record<string, unknown>]> = [
    ['a zero width', { width: 0 }],
    ['a negative height', { height: -1 }],
    ['a non-finite width', { width: Number.NaN }],
    ['a non-array competitors', { competitors: {} }],
    ['an unknown layout variant', { layoutVariant: 'atlantis' }],
    ['cells of the wrong length', { cells: ['street'] }],
    ['an invalid district zone', { districts: [{ position: { x: 1, y: 1 }, zone: 'downtown' }] }],
  ]

  it.each(cityMapCases)('rejects a city map with %s', (_label, patch) => {
    expect(() => parseSimulationState(stateWithCityMap(patch))).toThrow(/cityMap/i)
  })

  it('rejects city map cells with an unknown kind', () => {
    const state = createTestSimulation()
    const cells = [...(state.cityMap?.cells ?? [])]
    cells[0] = 'lava' as never

    expect(() => parseSimulationState({ ...state, cityMap: { ...state.cityMap!, cells } })).toThrow(
      /cells/i,
    )
  })

  it('rejects a competitor with a non-finite position', () => {
    const state = createTestSimulation()
    const competitor = {
      ...state.cityMap!.competitors[0]!,
      position: { x: Number.NaN, y: 1 },
    }

    expect(() =>
      parseSimulationState({
        ...state,
        cityMap: { ...state.cityMap!, competitors: [competitor] },
      }),
    ).toThrow(/cityMap/i)
  })

  it('rejects a competitor with a broken price map', () => {
    const state = createTestSimulation()
    const competitor = {
      ...state.cityMap!.competitors[0]!,
      priceCents: { 'prod-milk': 'cheap' },
    }

    expect(() =>
      parseSimulationState({
        ...state,
        cityMap: { ...state.cityMap!, competitors: [competitor] },
      }),
    ).toThrow(/priceCents/i)
  })

  it('normalizes a legacy city map without cells, districts or layout variant', () => {
    const state = createTestSimulation()
    const { width, height } = state.cityMap!
    const legacyMap = {
      width,
      height,
      competitors: state.cityMap!.competitors.map((competitor) => ({
        id: competitor.id,
        name: competitor.name,
        brand: competitor.brand,
        position: competitor.position,
        priceCents: competitor.priceCents,
        estimatedDailyRevenueCents: competitor.estimatedDailyRevenueCents,
      })),
    }

    const imported = importStateJson(JSON.stringify({ ...state, cityMap: legacyMap }))

    expect(imported.cityMap?.cells).toHaveLength(width * height)
    expect(imported.cityMap?.layoutVariant).toBe('classic')
    expect(imported.cityMap?.mapCreated).toBe(true)
  })

  const adaptationCases: Array<[string, Record<string, unknown>]> = [
    ['a non-finite demand multiplier', { demandMultipliers: { 'prod-milk': Number.NaN } }],
    ['a negative demand multiplier', { demandMultipliers: { 'prod-milk': -1 } }],
    ['a non-finite baseline', { baselineDemand: { 'prod-milk': Number.POSITIVE_INFINITY } }],
    ['a negative baseline', { baselineDemand: { 'prod-milk': -1 } }],
    ['a non-finite market price', { marketPriceCents: { 'prod-milk': Number.NaN } }],
    ['a non-numeric market price', { marketPriceCents: { 'prod-milk': 'cheap' } }],
    ['a non-object multiplier map', { demandMultipliers: [] }],
  ]

  it.each(adaptationCases)('rejects adaptation with %s', (_label, patch) => {
    expect(() => parseSimulationState(stateWithAdaptation(patch))).toThrow(/adaptation/i)
  })

  it('fills missing adaptation maps with empty objects', () => {
    const state = createTestSimulation()
    const imported = importStateJson(
      JSON.stringify({ ...state, adaptation: { economy: state.adaptation.economy } }),
    )

    expect(imported.adaptation.demandMultipliers).toEqual({})
    expect(imported.adaptation.baselineDemand).toEqual({})
  })

  const salesRollingCases: Array<[string, Record<string, unknown>]> = [
    ['a non-array history', { 'prod-milk': 'oops' }],
    ['a non-finite entry', { 'prod-milk': [1, Number.NaN] }],
    ['a negative entry', { 'prod-milk': [1, -1] }],
  ]

  it.each(salesRollingCases)('rejects salesRolling with %s', (_label, patch) => {
    expect(() => parseSimulationState({ ...createTestSimulation(), salesRolling: patch })).toThrow(
      /salesRolling/i,
    )
  })

  it('rejects salesRolling that is not an object', () => {
    expect(() => parseSimulationState({ ...createTestSimulation(), salesRolling: [] })).toThrow(
      /salesRolling/i,
    )
  })

  it('keeps valid sales rolling history', () => {
    const imported = importStateJson(
      JSON.stringify(createTestSimulation({ salesRolling: { 'prod-milk': [1, 2, 3] } })),
    )

    expect(imported.salesRolling).toEqual({ 'prod-milk': [1, 2, 3] })
  })

  const revenueHistoryCases: Array<[string, Record<string, unknown>]> = [
    ['a non-finite revenue', { day: 1, revenueCents: Number.NaN, unitsSold: 1 }],
    ['a negative revenue', { day: 1, revenueCents: -1, unitsSold: 1 }],
    ['a fractional day', { day: 1.5, revenueCents: 100, unitsSold: 1 }],
    ['a non-finite units sold', { day: 1, revenueCents: 100, unitsSold: Number.POSITIVE_INFINITY }],
  ]

  it.each(revenueHistoryCases)('rejects dailyRevenueHistory with %s', (_label, snapshot) => {
    expect(() =>
      parseSimulationState({ ...createTestSimulation(), dailyRevenueHistory: [snapshot] }),
    ).toThrow(/dailyRevenueHistory/i)
  })

  it('rejects dailyRevenueHistory that is not an array', () => {
    expect(() =>
      parseSimulationState({ ...createTestSimulation(), dailyRevenueHistory: {} }),
    ).toThrow(/dailyRevenueHistory/i)
  })

  const automationRuleCases: Array<[string, Record<string, unknown>]> = [
    ['a non-finite threshold', { minStock: Number.NaN }],
    ['an infinite quantity', { orderQty: Number.POSITIVE_INFINITY }],
    ['a negative threshold', { minStock: -1 }],
    ['a non-boolean enabled flag', { enabled: 'yes' }],
    ['a missing id', { id: undefined }],
    ['a missing product', { productId: undefined }],
    ['an unknown scope', { scope: 'galaxy' }],
    ['a non-finite target stock', { targetStock: Number.NaN }],
  ]

  it.each(automationRuleCases)('rejects an automation rule with %s', (_label, patch) => {
    const rule = {
      id: 'rule-1',
      productId: 'prod-milk',
      minStock: 5,
      orderQty: 10,
      enabled: true,
      ...patch,
    }

    expect(() =>
      parseSimulationState({ ...createTestSimulation(), automationRules: [rule] }),
    ).toThrow(/automationRules/i)
  })

  it('normalizes missing automation rule scope and order mode', () => {
    const imported = importStateJson(
      JSON.stringify(
        createTestSimulation({
          automationRules: [
            { id: 'rule-1', productId: 'prod-milk', minStock: 5, orderQty: 10, enabled: true },
          ],
        }),
      ),
    )

    expect(imported.automationRules[0]).toMatchObject({ scope: 'single', orderMode: 'fixed' })
  })

  it('keeps a valid automation budget ledger', () => {
    const imported = importStateJson(
      JSON.stringify(
        createTestSimulation({
          automationBudget: { day: 3, spentByStoreCents: { 'store-1': 1_234 } },
        }),
      ),
    )

    expect(imported.automationBudget).toEqual({
      day: 3,
      spentByStoreCents: { 'store-1': 1_234 },
    })
  })

  it('treats a missing automation budget as absent', () => {
    const imported = importStateJson(JSON.stringify(createTestSimulation()))

    expect(imported.automationBudget).toBeUndefined()
  })

  const automationBudgetCases: Array<[string, unknown]> = [
    ['a non-object value', 'oops'],
    ['a fractional day', { day: 1.5, spentByStoreCents: {} }],
    ['a non-finite day', { day: Number.NaN, spentByStoreCents: {} }],
    ['a negative day', { day: -1, spentByStoreCents: {} }],
    ['a non-object spend map', { day: 1, spentByStoreCents: [] }],
    ['a negative spend', { day: 1, spentByStoreCents: { 'store-1': -1 } }],
    ['a non-numeric spend', { day: 1, spentByStoreCents: { 'store-1': 'lots' } }],
  ]

  it.each(automationBudgetCases)('rejects an automation budget with %s', (_label, value) => {
    expect(() => parseSimulationState(stateWithAutomationBudget(value))).toThrow(
      /automationBudget/i,
    )
  })

  it('applies the same deep validation inside an envelope', () => {
    const envelope = {
      version: STORAGE_SCHEMA_VERSION,
      savedAt: CREATED_AT,
      state: stateWithCatalogItem({ costCents: Number.NaN }),
    }

    expect(() => importStateJson(JSON.stringify(envelope))).toThrow(/catalog/i)
  })

  it('applies the same deep validation to a raw state', () => {
    expect(() =>
      importStateJson(JSON.stringify(stateWithCatalogItem({ costCents: Number.NaN }))),
    ).toThrow(/catalog/i)
  })

  it('returns null from loadState for a stored payload with a broken catalog', () => {
    const storage = createMemoryStorage()
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_SCHEMA_VERSION,
        savedAt: CREATED_AT,
        state: stateWithCatalogItem({ priceCents: -5 }),
      }),
    )

    expect(loadState(storage)).toBeNull()
  })
})
