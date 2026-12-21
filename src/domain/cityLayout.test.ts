import { describe, expect, it } from 'vitest'
import { CITY_MAP_HEIGHT, CITY_MAP_WIDTH } from './economy'
import {
  buildDefaultCityCells,
  getCityCellKind,
  getPopulationDemandFactor,
  isRetailPlacementCell,
  listCellsOfKind,
  type CityCellKind,
} from './cityLayout'
import { createDefaultCityMap } from './cityMap'
import { createInitialState } from './initialState'

describe('buildDefaultCityCells', () => {
  it('fills the map grid with a non-rectangular city', () => {
    const cells = buildDefaultCityCells(CITY_MAP_WIDTH, CITY_MAP_HEIGHT)
    expect(cells).toHaveLength(CITY_MAP_WIDTH * CITY_MAP_HEIGHT)
    const voids = cells.filter((c) => c === 'void').length
    const streets = cells.filter((c) => c === 'street').length
    const commercial = cells.filter((c) => c === 'commercial').length
    expect(voids).toBeGreaterThan(CITY_MAP_WIDTH)
    expect(streets).toBeGreaterThan(10)
    expect(commercial).toBeGreaterThanOrEqual(8)
  })

  it('has higher population factor in dense districts than on the outskirts', () => {
    const cells = buildDefaultCityCells(CITY_MAP_WIDTH, CITY_MAP_HEIGHT)
    const cityMap = { width: CITY_MAP_WIDTH, height: CITY_MAP_HEIGHT, competitors: [], cells }
    const high = listCellsOfKind(cityMap, 'residential_high')
    const low = listCellsOfKind(cityMap, 'residential_low')
    expect(high.length).toBeGreaterThan(0)
    expect(low.length).toBeGreaterThan(0)
    const highFactor = getPopulationDemandFactor(cityMap, high[0]!)
    const lowFactor = getPopulationDemandFactor(cityMap, low[0]!)
    expect(highFactor).toBeGreaterThan(lowFactor)
  })
})

describe('retail placement cells', () => {
  it('only commercial cells allow new shop space', () => {
    const kinds: CityCellKind[] = [
      'void',
      'street',
      'park',
      'residential_low',
      'residential_mid',
      'residential_high',
      'commercial',
    ]
    expect(kinds.filter(isRetailPlacementCell)).toEqual(['commercial'])
  })

  it('default city map includes layout cells and commercial rival slots', () => {
    const state = createInitialState()
    const cityMap = createDefaultCityMap(state.catalog, state.adaptation)
    expect(cityMap.cells?.length).toBe(CITY_MAP_WIDTH * CITY_MAP_HEIGHT)
    for (const rival of cityMap.competitors) {
      expect(getCityCellKind(cityMap, rival.position)).toBe('commercial')
    }
  })
})
