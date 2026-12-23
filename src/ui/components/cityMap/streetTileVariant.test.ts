import { describe, expect, it } from 'vitest'
import { classifyStreetTile, type StreetNeighborMask } from './streetTileVariant'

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

  it('returns straight-y when only y-axis neighbors are streets', () => {
    const mask: StreetNeighborMask = { west: false, east: false, north: true, south: true }
    expect(classifyStreetTile(mask)).toBe('straight-y')
  })
})
