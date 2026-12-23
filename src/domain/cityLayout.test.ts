import { describe, expect, it } from 'vitest'
import { CITY_MAP_HEIGHT, CITY_MAP_WIDTH } from './economy'
import {
  buildCityLayout,
  buildDefaultCityCells,
  CITY_LAYOUT_VARIANTS,
  getCityCellKind,
  getPopulationDemandFactor,
  isRetailPlacementCell,
  listCellsOfKind,
  listCityDistrictLabels,
  pickDefaultCompetitorPositions,
  pickDefaultStallPosition,
  type CityCellKind,
} from './cityLayout'
import { listAdjacentStreetIntersectionPairs } from './streetTileLayout'
import { createDefaultCityMap, mapDistance } from './cityMap'
import { createInitialState } from './initialState'
import type { CityMapState, MapPosition } from './types'

function cityMapFrom(cells: CityCellKind[]): CityMapState {
  return { width: CITY_MAP_WIDTH, height: CITY_MAP_HEIGHT, competitors: [], cells }
}

function countComponents(cells: CityCellKind[], kind: CityCellKind): number {
  const width = CITY_MAP_WIDTH
  const height = CITY_MAP_HEIGHT
  const seen = new Set<string>()
  let components = 0
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (cells[y * width + x] !== kind || seen.has(`${x},${y}`)) continue
      components += 1
      const stack: MapPosition[] = [{ x, y }]
      seen.add(`${x},${y}`)
      while (stack.length > 0) {
        const p = stack.pop()!
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const nx = p.x + dx
          const ny = p.y + dy
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
          if (cells[ny * width + nx] !== kind || seen.has(`${nx},${ny}`)) continue
          seen.add(`${nx},${ny}`)
          stack.push({ x: nx, y: ny })
        }
      }
    }
  }
  return components
}

/** Maximal groups of non-street, non-void cells: district territory. */
function districtTerritories(cells: CityCellKind[]): MapPosition[][] {
  const width = CITY_MAP_WIDTH
  const height = CITY_MAP_HEIGHT
  const isTerritory = (x: number, y: number): boolean => {
    const kind = cells[y * width + x]
    return kind != null && kind !== 'street' && kind !== 'void'
  }
  const seen = new Set<string>()
  const territories: MapPosition[][] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isTerritory(x, y) || seen.has(`${x},${y}`)) continue
      const territory: MapPosition[] = []
      const stack: MapPosition[] = [{ x, y }]
      seen.add(`${x},${y}`)
      while (stack.length > 0) {
        const p = stack.pop()!
        territory.push(p)
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const nx = p.x + dx
          const ny = p.y + dy
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
          if (!isTerritory(nx, ny) || seen.has(`${nx},${ny}`)) continue
          seen.add(`${nx},${ny}`)
          stack.push({ x: nx, y: ny })
        }
      }
      territories.push(territory)
    }
  }
  return territories
}

function touchesStreet(cells: CityCellKind[], pos: MapPosition): boolean {
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const nx = pos.x + dx
    const ny = pos.y + dy
    if (nx < 0 || ny < 0 || nx >= CITY_MAP_WIDTH || ny >= CITY_MAP_HEIGHT) continue
    if (cells[ny * CITY_MAP_WIDTH + nx] === 'street') return true
  }
  return false
}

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

  it('connects every street into one arterial network', () => {
    for (const variant of CITY_LAYOUT_VARIANTS) {
      for (let seed = 0; seed < 12; seed += 1) {
        const cells = buildDefaultCityCells(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, variant, seed)
        expect(countComponents(cells, 'street'), `variant=${variant} seed=${seed}`).toBe(1)
      }
    }
  })

  it('separates districts with voids and links each territory to a road', () => {
    const cells = buildDefaultCityCells(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, 'classic', 42)
    const territories = districtTerritories(cells)
    expect(territories.length).toBeGreaterThanOrEqual(3)
    for (const territory of territories) {
      const residentialKinds = new Set(
        territory
          .map((p) => cells[p.y * CITY_MAP_WIDTH + p.x]!)
          .filter((kind) => kind.startsWith('residential')),
      )
      // A territory is one district, so it cannot mix density zones.
      expect(residentialKinds.size).toBeLessThanOrEqual(1)
      // Districts are reachable only through the road network.
      expect(territory.some((p) => touchesStreet(cells, p))).toBe(true)
    }
  })

  it('keeps district centers and their labels apart', () => {
    for (const variant of CITY_LAYOUT_VARIANTS) {
      const layout = buildCityLayout(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, variant, 42)
      expect(layout.districts.length).toBeGreaterThanOrEqual(3)
      // One city center only: it is the district nearest to the map middle.
      const centers = layout.districts.filter((district) => district.zone === 'center')
      expect(centers, variant).toHaveLength(1)
      const middle = { x: CITY_MAP_WIDTH / 2, y: CITY_MAP_HEIGHT / 2 }
      const nearest = [...layout.districts].sort(
        (a, b) => mapDistance(a.position, middle) - mapDistance(b.position, middle),
      )[0]
      expect(centers[0]).toEqual(nearest)
      for (let i = 0; i < layout.districts.length; i += 1) {
        for (let j = i + 1; j < layout.districts.length; j += 1) {
          expect(
            mapDistance(layout.districts[i]!.position, layout.districts[j]!.position),
            `${variant}: district ${i} vs ${j}`,
          ).toBeGreaterThanOrEqual(5)
        }
      }
      const labels = listCityDistrictLabels({
        ...cityMapFrom(layout.cells),
        districts: layout.districts,
      })
      expect(labels.some((label) => label.label === 'Окраины')).toBe(true)
      for (let i = 0; i < labels.length; i += 1) {
        for (let j = i + 1; j < labels.length; j += 1) {
          expect(
            mapDistance(labels[i]!.position, labels[j]!.position),
            `${labels[i]!.label} vs ${labels[j]!.label}`,
          ).toBeGreaterThanOrEqual(5)
        }
      }
    }
  })

  it('shows at most one label per district kind on maps without stored districts', () => {
    for (const variant of CITY_LAYOUT_VARIANTS) {
      const cells = buildDefaultCityCells(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, variant, 42)
      const labels = listCityDistrictLabels(cityMapFrom(cells)).map((label) => label.label)
      expect(labels, variant).toEqual([...new Set(labels)])
    }
  })

  it('spreads shop spaces evenly instead of clustering them', () => {
    for (const variant of CITY_LAYOUT_VARIANTS) {
      const layout = buildCityLayout(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, variant, 42)
      const cityMap = { ...cityMapFrom(layout.cells), districts: layout.districts }
      const commercial = listCellsOfKind(cityMap, 'commercial')
      expect(commercial.length, variant).toBeGreaterThanOrEqual(8)
      for (let i = 0; i < commercial.length; i += 1) {
        for (let j = i + 1; j < commercial.length; j += 1) {
          expect(
            mapDistance(commercial[i]!, commercial[j]!),
            `${variant}: commercial ${i} vs ${j}`,
          ).toBeGreaterThanOrEqual(2.8)
        }
      }
      // Every district gets a purchasable shop space.
      for (const district of layout.districts) {
        expect(
          commercial.some((spot) =>
            layout.districts.every(
              (other) => mapDistance(spot, district.position) <= mapDistance(spot, other.position),
            ),
          ),
          `${variant}: district at ${district.position.x},${district.position.y}`,
        ).toBe(true)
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

  it('distributes every residential zone as its own district', () => {
    const cells = buildDefaultCityCells(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, 'classic', 42)
    const kinds = new Set<CityCellKind>()
    for (const territory of districtTerritories(cells)) {
      const residential = territory
        .map((p) => cells[p.y * CITY_MAP_WIDTH + p.x]!)
        .filter((kind) => kind.startsWith('residential'))
      if (residential.length > 0) kinds.add(residential[0]!)
    }
    expect(kinds).toEqual(new Set(['residential_high', 'residential_mid', 'residential_low']))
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

    // The stall belongs to an outskirts district.
    const nearestDistrict = [...cityMap.districts!].sort(
      (a, b) => mapDistance(spot!, a.position) - mapDistance(spot!, b.position),
    )[0]!
    expect(nearestDistrict.zone).toBe('outskirts')
  })
})
