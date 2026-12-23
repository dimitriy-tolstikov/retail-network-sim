import { describe, expect, it } from 'vitest'
import { createDefaultCityMap } from './cityMap'
import { ensureCityMap, ensureStallStorePositions, mapDistance } from './cityMap'
import { getCellCompetitionFactor, getCellDemandFactor } from './cityMapCells'
import { listCellsOfKind } from './cityLayout'
import { createInitialState } from './initialState'
import { createTestSimulation } from '@/test/fixtures'
import { getCityCellKind } from './cityLayout'

describe('ensureStallStorePositions', () => {
  it('assigns a street address to stall stores without position', () => {
    const state = ensureCityMap(createInitialState())
    expect(state.stores[0]?.position).toBeDefined()
    const pos = state.stores[0]?.position
    expect(pos).toBeDefined()
    const cityMap = state.cityMap!
    expect(['street', 'park']).toContain(getCityCellKind(cityMap, pos!))
    const neighbors = [
      { x: pos!.x + 1, y: pos!.y },
      { x: pos!.x - 1, y: pos!.y },
      { x: pos!.x, y: pos!.y + 1 },
      { x: pos!.x, y: pos!.y - 1 },
    ].filter((n) => n.x >= 0 && n.y >= 0 && n.x < cityMap.width && n.y < cityMap.height)
    expect(neighbors.some((n) => getCityCellKind(cityMap, n) === 'residential_low')).toBe(true)
  })

  it('does not move stores that already have a position', () => {
    const positioned = createTestSimulation({
      stage: 'stall',
      stores: [{ id: 'store-1', name: 'Ларёк', stockLots: [], position: { x: 2, y: 2 } }],
    })
    const next = ensureStallStorePositions(positioned)
    expect(next.stores[0]?.position).toEqual({ x: 2, y: 2 })
  })
})

describe('map cell demand metrics', () => {
  it('reports lower demand near a competitor than in a quiet commercial cell', () => {
    const base = createTestSimulation({ stage: 'shop' })
    const cityMap = createDefaultCityMap(base.catalog, base.adaptation)
    const near = cityMap.competitors[0]!.position
    const commercial = listCellsOfKind(cityMap, 'commercial')
    const quiet = commercial.reduce(
      (best, pos) => {
        const score = cityMap.competitors.reduce(
          (min, rival) => Math.min(min, mapDistance(pos, rival.position)),
          Infinity,
        )
        return score > best.score ? { pos, score } : best
      },
      { pos: commercial[0]!, score: -1 },
    ).pos

    const nearDemand = getCellDemandFactor({ ...base, cityMap, stores: [] }, near)
    const quietDemand = getCellDemandFactor({ ...base, cityMap, stores: [] }, quiet)

    expect(getCellCompetitionFactor({ ...base, cityMap }, near)).toBeLessThan(
      getCellCompetitionFactor({ ...base, cityMap }, quiet),
    )
    expect(nearDemand).toBeLessThan(quietDemand)
  })
})
