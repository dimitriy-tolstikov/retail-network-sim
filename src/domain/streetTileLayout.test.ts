import { describe, expect, it } from 'vitest'
import {
  classifyStreetTile,
  isStreetIntersectionAt,
  listAdjacentStreetIntersectionPairs,
  type StreetNeighborMask,
} from './streetTileLayout'
import type { CityCellKind } from './types'

describe('classifyStreetTile', () => {
  it('returns intersection for four-way and T-junctions', () => {
    const fourWay: StreetNeighborMask = { west: true, east: true, north: true, south: true }
    const tee: StreetNeighborMask = { west: true, east: true, north: true, south: false }
    expect(classifyStreetTile(fourWay)).toBe('intersection')
    expect(classifyStreetTile(tee)).toBe('intersection')
  })

  it('returns straight-x when only x-axis neighbors are streets', () => {
    const mask: StreetNeighborMask = { west: true, east: true, north: false, south: false }
    expect(classifyStreetTile(mask)).toBe('straight-x')
  })
})

describe('listAdjacentStreetIntersectionPairs', () => {
  it('detects two neighboring intersection streets', () => {
    const w = 2
    const cells: CityCellKind[] = ['street', 'street', 'street', 'street']
    expect(isStreetIntersectionAt(cells, w, 2, 0, 0)).toBe(true)
    expect(isStreetIntersectionAt(cells, w, 2, 1, 0)).toBe(true)
    const pairs = listAdjacentStreetIntersectionPairs(cells, w, 2)
    expect(pairs.length).toBeGreaterThan(0)
    expect(
      pairs.some(
        ([a, b]) =>
          (a.x === 0 && a.y === 0 && b.x === 1 && b.y === 0) ||
          (b.x === 0 && b.y === 0 && a.x === 1 && a.y === 0),
      ),
    ).toBe(true)
  })
})
