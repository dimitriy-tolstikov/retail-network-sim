import { describe, expect, it } from 'vitest'
import { CITY_MAP_HEIGHT, CITY_MAP_WIDTH } from './economy'
import {
  buildDefaultCityCells,
  CITY_LAYOUT_VARIANTS,
  getCityCellKind,
  getPopulationDemandFactor,
  isRetailPlacementCell,
  listCellsOfKind,
  pickDefaultCompetitorPositions,
  pickDefaultStallPosition,
  type CityCellKind,
} from './cityLayout'
import { listAdjacentStreetIntersectionPairs } from './streetTileLayout'
import { createDefaultCityMap, mapDistance } from './cityMap'
import { createInitialState } from './initialState'
import type { MapPosition } from './types'

describe('buildDefaultCityCells', () => {
  it('never places orthogonal neighboring street intersections', () => {
    for (const variant of CITY_LAYOUT_VARIANTS) {
      for (let seed = 0; seed < 24; seed += 1) {
        const cells = buildDefaultCityCells(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, variant, seed)
        const pairs = listAdjacentStreetIntersectionPairs(cells, CITY_MAP_WIDTH, CITY_MAP_HEIGHT)
        expect(pairs, `variant=${variant} seed=${seed}`).toEqual([])
      }
    }
  })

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

  it('spreads competitor slots with maximin spacing', () => {
    const state = createInitialState()
    const cityMap = createDefaultCityMap(state.catalog, state.adaptation)
    const positions = cityMap.competitors.map((c) => c.position)
    expect(positions.length).toBeGreaterThanOrEqual(4)

    let minPairDist = Infinity
    for (let i = 0; i < positions.length; i += 1) {
      for (let j = i + 1; j < positions.length; j += 1) {
        minPairDist = Math.min(minPairDist, mapDistance(positions[i]!, positions[j]!))
      }
    }
    expect(minPairDist).toBeGreaterThanOrEqual(3)
  })

  it('distributes residential zones across the map (not only radial rings)', () => {
    const cells = buildDefaultCityCells(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, 'classic', 42)
    const cityMap = { width: CITY_MAP_WIDTH, height: CITY_MAP_HEIGHT, competitors: [], cells }

    const mids = listCellsOfKind(cityMap, 'residential_mid')
    const highs = listCellsOfKind(cityMap, 'residential_high')
    const lows = listCellsOfKind(cityMap, 'residential_low')
    expect(highs.length).toBeGreaterThan(0)
    expect(mids.length).toBeGreaterThan(0)
    expect(lows.length).toBeGreaterThan(0)

    function centroidOf(kind: CityCellKind): MapPosition {
      const patch = listCellsOfKind(cityMap, kind)
      const sx = patch.reduce((s, p) => s + p.x, 0)
      const sy = patch.reduce((s, p) => s + p.y, 0)
      return { x: sx / patch.length, y: sy / patch.length }
    }

    const cHigh = centroidOf('residential_high')
    const cMid = centroidOf('residential_mid')
    const cLow = centroidOf('residential_low')

    const spreadPairs = [
      mapDistance(cHigh, cMid),
      mapDistance(cHigh, cLow),
      mapDistance(cMid, cLow),
    ]
    for (const d of spreadPairs) {
      expect(d).toBeGreaterThanOrEqual(4)
    }

    const center = { x: CITY_MAP_WIDTH / 2, y: CITY_MAP_HEIGHT / 2 }
    const centroidDistances = [cHigh, cMid, cLow].map((c) => mapDistance(c, center))
    expect(Math.max(...centroidDistances)).toBeGreaterThanOrEqual(4)
  })

  it('pickDefaultCompetitorPositions matches spread on draft maps', () => {
    const state = createInitialState()
    const base = createDefaultCityMap(state.catalog, state.adaptation)
    const draft = { ...base, competitors: [] }
    const picked = pickDefaultCompetitorPositions(draft, 6)
    expect(picked).toHaveLength(6)
    const unique = new Set(picked.map((p) => `${p.x},${p.y}`))
    expect(unique.size).toBe(6)
  })

  it('pickDefaultStallPosition favors outskirts near residential_low', () => {
    const state = createInitialState()
    const cityMap = createDefaultCityMap(state.catalog, state.adaptation)
    const spot = pickDefaultStallPosition(cityMap, [])
    expect(spot).toBeDefined()
    const kind = getCityCellKind(cityMap, spot!)
    expect(['street', 'park']).toContain(kind)

    const cx = CITY_MAP_WIDTH / 2
    const cy = CITY_MAP_HEIGHT / 2
    const dist = (p: MapPosition) => (p.x - cx) ** 2 + (p.y - cy) ** 2
    const allStreets = [...listCellsOfKind(cityMap, 'street'), ...listCellsOfKind(cityMap, 'park')]
    const nearLow = allStreets.filter((p) =>
      [
        { x: p.x + 1, y: p.y },
        { x: p.x - 1, y: p.y },
        { x: p.x, y: p.y + 1 },
        { x: p.x, y: p.y - 1 },
      ]
        .filter((n) => n.x >= 0 && n.y >= 0 && n.x < cityMap.width && n.y < cityMap.height)
        .some((n) => getCityCellKind(cityMap, n) === 'residential_low'),
    )
    expect(nearLow.length).toBeGreaterThan(0)
    const bestAmongLow = [...nearLow].sort((a, b) => dist(b) - dist(a))[0]!
    expect(spot).toEqual(bestAmongLow)
  })
})
