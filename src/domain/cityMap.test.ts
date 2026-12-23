import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { getDailyDemandForStore } from './demand'
import { farthestCommercialFrom, listCellsOfKind } from './cityLayout'
import {
  acquireCompetitorStore,
  canPlaceGreenfieldStore,
  createDefaultCityMap,
  getLocalizedMarketPriceCents,
  getProximityDemandFactor,
  getStorePlacementCostCents,
  mapDistance,
  openNetworkStoreAt,
  ensureCityMap,
  type MapPosition,
} from './cityMap'
import { createInitialState } from './initialState'
import { upgradeStage } from './stages'
import { GREENFIELD_STORE_COST_CENTS, SHOP_UPGRADE_COST_CENTS } from './economy'
import { DomainError } from './types'

function farCommercialSpot(cityMap: ReturnType<typeof createDefaultCityMap>): MapPosition {
  const occupied = new Set(cityMap.competitors.map((c) => `${c.position.x},${c.position.y}`))
  const vacant = listCellsOfKind(cityMap, 'commercial').filter(
    (spot) => !occupied.has(`${spot.x},${spot.y}`),
  )
  return (
    farthestCommercialFrom(
      cityMap,
      cityMap.competitors.map((c) => c.position),
    ) ??
    vacant[0] ?? { x: 1, y: 1 }
  )
}

describe('mapDistance', () => {
  it('uses euclidean distance', () => {
    expect(mapDistance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
  })
})

describe('ensureCityMap', () => {
  it('does not regenerate the map when zero competitors remain', () => {
    const base = createTestSimulation()
    const withMap = ensureCityMap(base)
    const emptied = { ...withMap, cityMap: { ...withMap.cityMap!, competitors: [] } }

    const ensured = ensureCityMap(emptied)
    expect(ensured.cityMap!.cells).toEqual(emptied.cityMap!.cells)
    expect(ensured.cityMap!.competitors).toHaveLength(0)
  })
})

describe('createDefaultCityMap', () => {
  it('places several competitors', () => {
    const state = createInitialState()
    const cityMap = createDefaultCityMap(state.catalog, state.adaptation)
    expect(cityMap.competitors.length).toBeGreaterThanOrEqual(4)
    expect(cityMap.width).toBeGreaterThan(0)
  })
})

describe('proximity demand', () => {
  it('reduces demand when opening close to a rival at similar prices', () => {
    const base = createTestSimulation({ stage: 'shop' })
    const cityMap = createDefaultCityMap(base.catalog, base.adaptation)
    const rival = cityMap.competitors[0]!
    const nearRival = { ...rival.position }

    const farSpot = farCommercialSpot(cityMap)
    const farStore = {
      ...base.stores[0]!,
      position: farSpot,
    }
    const nearStore = {
      ...base.stores[0]!,
      position: nearRival,
    }

    const farState = { ...base, cityMap, stores: [farStore] }
    const nearState = { ...base, cityMap, stores: [nearStore] }

    const farFactor = getProximityDemandFactor(farState, farStore)
    const nearFactor = getProximityDemandFactor(nearState, nearStore)

    expect(nearFactor).toBeLessThan(farFactor)
    expect(nearFactor).toBeGreaterThanOrEqual(0.2)
  })

  it('getDailyDemandForStore is lower near rival than far away', () => {
    const base = createTestSimulation({ stage: 'shop' })
    const cityMap = createDefaultCityMap(base.catalog, base.adaptation)
    const rival = cityMap.competitors[0]!

    const farSpot = farCommercialSpot(cityMap)
    const far = getDailyDemandForStore(
      { ...base, cityMap, stores: [{ ...base.stores[0]!, position: farSpot }] },
      base.stores[0]!.id,
      base.catalog[0]!.id,
    )
    const near = getDailyDemandForStore(
      {
        ...base,
        cityMap,
        stores: [{ ...base.stores[0]!, position: { ...rival.position } }],
      },
      base.stores[0]!.id,
      base.catalog[0]!.id,
    )

    expect(near).toBeLessThan(far)
  })
})

describe('localized market price', () => {
  it('weights nearby competitor shelf prices', () => {
    const base = createTestSimulation({ stage: 'shop' })
    const cityMap = createDefaultCityMap(base.catalog, base.adaptation)
    const rival = cityMap.competitors[0]!
    const productId = base.catalog[0]!.id
    const bumped = {
      ...cityMap,
      competitors: cityMap.competitors.map((c) =>
        c.id === rival.id
          ? {
              ...c,
              priceCents: { ...c.priceCents, [productId]: 50_000 },
            }
          : c,
      ),
    }

    const store = { ...base.stores[0]!, position: { ...rival.position } }
    const localized = getLocalizedMarketPriceCents(
      { ...base, cityMap: bumped, stores: [store] },
      store.id,
      productId,
    )
    const global = base.adaptation.marketPriceCents?.[productId] ?? 0

    expect(localized).toBeGreaterThan(global)
  })
})

describe('placement and opening', () => {
  it('rejects overlapping greenfield placement', () => {
    const state = createInitialState()
    const cityMap = createDefaultCityMap(state.catalog, state.adaptation)
    const occupied = cityMap.competitors[0]!.position
    expect(canPlaceGreenfieldStore({ ...state, cityMap }, occupied)).toBe(false)
    const farSpot = farCommercialSpot(cityMap)
    expect(canPlaceGreenfieldStore({ ...state, cityMap }, farSpot)).toBe(true)
  })

  it('upgradeStage requires placement for stall→shop', () => {
    const ready = {
      ...createInitialState(),
      companyCashCents: SHOP_UPGRADE_COST_CENTS + GREENFIELD_STORE_COST_CENTS,
    }
    expect(() =>
      upgradeStage(ready, {
        at: '2026-01-01T00:00:00.000Z',
        operationId: 'op-up',
      }),
    ).toThrow(DomainError)

    const next = upgradeStage(ready, {
      at: '2026-01-01T00:00:00.000Z',
      operationId: 'op-up',
      placement: {
        position: farCommercialSpot(createDefaultCityMap(ready.catalog, ready.adaptation)),
        mode: 'greenfield',
      },
    })
    expect(next.stores[0]?.position).toBeDefined()
  })

  it('acquire competitor costs more than greenfield', () => {
    const state = createInitialState()
    const cityMap = createDefaultCityMap(state.catalog, state.adaptation)
    const rival = cityMap.competitors[0]!
    const green = getStorePlacementCostCents('greenfield')
    const buy = getStorePlacementCostCents('acquire', rival.id, cityMap)
    expect(buy).toBeGreaterThan(green * 5)
  })

  it('acquire removes rival and places store', () => {
    const base = createTestSimulation({
      stage: 'network',
      companyCashCents: 500_000_000,
    })
    const cityMap = createDefaultCityMap(base.catalog, base.adaptation)
    const rival = cityMap.competitors[0]!
    const withMap = { ...base, cityMap }

    const next = acquireCompetitorStore(withMap, rival.id, {
      at: '2026-01-01T00:00:00.000Z',
      operationId: 'op-buy',
      storeName: 'Купленная точка',
    })

    expect(next.cityMap!.competitors.some((c) => c.id === rival.id)).toBe(false)
    const bought = next.stores.find((s) => s.position?.x === rival.position.x)
    expect(bought?.name).toBe('Купленная точка')
  })

  it('openNetworkStoreAt adds a store on network stage', () => {
    const base = createTestSimulation({
      stage: 'network',
      companyCashCents: 200_000_000,
      stores: [
        {
          id: 'store-1',
          name: 'Магазин №1',
          stockLots: [],
          position: { x: 8, y: 2 },
        },
        { id: 'store-2', name: 'Магазин №2', stockLots: [], position: { x: 10, y: 4 } },
      ],
    })
    const cityMap = createDefaultCityMap(base.catalog, base.adaptation)
    const openSpot = farthestCommercialFrom(cityMap, [
      ...(cityMap.competitors.map((c) => c.position) ?? []),
      { x: 8, y: 2 },
      { x: 10, y: 4 },
    ])

    const next = openNetworkStoreAt(
      { ...base, cityMap },
      {
        position: openSpot ?? { x: 1, y: 1 },
        mode: 'greenfield',
        storeName: 'Магазин №3',
        at: '2026-01-01T00:00:00.000Z',
        operationId: 'op-open',
      },
    )

    expect(next.stores).toHaveLength(3)
    expect(next.stores[2]?.position).toEqual(openSpot)
  })
})

describe('population density on map', () => {
  it('raises demand in dense districts vs outskirts without rival penalty', () => {
    const base = createTestSimulation({ stage: 'shop' })
    const cityMap = createDefaultCityMap(base.catalog, base.adaptation)
    const quietMap = { ...cityMap, competitors: [] }
    const dense = listCellsOfKind(quietMap, 'residential_high')[0]
    const sparse = listCellsOfKind(quietMap, 'residential_low')[0]
    if (!dense || !sparse) return

    const denseStore = { ...base.stores[0]!, position: dense }
    const sparseStore = { ...base.stores[0]!, position: sparse }
    const denseFactor = getProximityDemandFactor(
      { ...base, cityMap: quietMap, stores: [] },
      denseStore,
    )
    const sparseFactor = getProximityDemandFactor(
      { ...base, cityMap: quietMap, stores: [] },
      sparseStore,
    )
    expect(denseFactor).toBeGreaterThan(sparseFactor)
  })
})
