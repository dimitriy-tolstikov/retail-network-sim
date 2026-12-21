import { describe, expect, it } from 'vitest'
import { layerOverlayFill } from './layerColors'

describe('layerOverlayFill', () => {
  it('returns distinct overlays for demand and competition modes', () => {
    const demand = layerOverlayFill('demand', 'commercial', 1.1, 0.9)
    const competition = layerOverlayFill('competition', 'commercial', 1.1, 0.35)
    expect(demand).not.toEqual(competition)
    expect(demand.startsWith('rgba')).toBe(true)
  })

  it('tints residential districts in districts mode', () => {
    const high = layerOverlayFill('districts', 'residential_high', 1, 1)
    const street = layerOverlayFill('districts', 'street', 1, 1)
    expect(high).not.toEqual(street)
  })
})
