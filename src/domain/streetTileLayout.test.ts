import { describe, expect, it } from 'vitest'
import {
  classifyStreetTile,
  isStreetIntersectionAt,
  isMainAvenueCell,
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

describe('isMainAvenueCell', () => {
  const w = 10
  const kindAtFor = (cells: CityCellKind[], height: number) => (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= height) return 'void' as CityCellKind
    return cells[y * w + x] ?? 'void'
  }

  it('marks a straight street on the x % 5 trunk as a main avenue', () => {
    const cells: CityCellKind[] = Array.from({ length: w }, (_, i) =>
      i >= 3 && i <= 7 ? 'street' : 'residential_mid',
    )
    const kindAt = kindAtFor(cells, 1)
    expect(isMainAvenueCell('street', kindAt, 5, 0)).toBe(true)
    expect(isMainAvenueCell('street', kindAt, 7, 0)).toBe(false)
  })

  it('marks a straight street on the y % 4 trunk as a main avenue', () => {
    const h = 10
    const cells: CityCellKind[] = Array.from({ length: w * h }, (_, i) =>
      i % w === 6 && Math.floor(i / w) >= 4 && Math.floor(i / w) <= 8
        ? 'street'
        : 'residential_mid',
    )
    const kindAt = kindAtFor(cells, h)
    expect(isMainAvenueCell('street', kindAt, 6, 6)).toBe(true)
    expect(isMainAvenueCell('street', kindAt, 6, 4)).toBe(false)
    expect(isMainAvenueCell('street', kindAt, 6, 9)).toBe(false)
  })

  it('never marks non-straight or off-trunk streets', () => {
    const cells: CityCellKind[] = Array.from(
      { length: w },
      (_, i) => (i === 4 ? 'street' : 'residential_mid') as CityCellKind,
    )
    const kindAt = kindAtFor(cells, 1)
    expect(isMainAvenueCell('street', kindAt, 0, 0)).toBe(false)
    expect(isMainAvenueCell('street', kindAt, 4, 0)).toBe(false)
    expect(isMainAvenueCell('residential_mid', kindAt, 5, 0)).toBe(false)
  })
})
