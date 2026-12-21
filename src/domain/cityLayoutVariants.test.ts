import { describe, expect, it } from 'vitest'
import { CITY_MAP_HEIGHT, CITY_MAP_WIDTH } from './economy'
import {
  buildDefaultCityCells,
  CITY_LAYOUT_VARIANTS,
  cityLayoutVariantLabel,
  pickCityLayoutVariantFromSeed,
} from './cityLayout'

describe('city layout variants', () => {
  it('exposes labeled variants and stable seed pick', () => {
    for (const variant of CITY_LAYOUT_VARIANTS) {
      expect(cityLayoutVariantLabel(variant).length).toBeGreaterThan(3)
    }
    expect(pickCityLayoutVariantFromSeed(42)).toBe(pickCityLayoutVariantFromSeed(42))
  })

  it('generates playable grids for every variant', () => {
    for (const variant of CITY_LAYOUT_VARIANTS) {
      const cells = buildDefaultCityCells(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, variant)
      expect(cells).toHaveLength(CITY_MAP_WIDTH * CITY_MAP_HEIGHT)
      const commercial = cells.filter((c) => c === 'commercial').length
      const streets = cells.filter((c) => c === 'street').length
      expect(commercial).toBeGreaterThanOrEqual(6)
      expect(streets).toBeGreaterThanOrEqual(8)
    }
  })

  it('produces different terrain fingerprints between harbor and ring', () => {
    const harbor = buildDefaultCityCells(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, 'harbor').join('')
    const ring = buildDefaultCityCells(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, 'ring').join('')
    expect(harbor).not.toEqual(ring)
  })
})
