import { describe, expect, it } from 'vitest'
import { layerOverlayFill } from './layerColors'

function alphaOf(color: string): number {
  const match = color.match(/rgba\([^)]*,\s*([\d.]+)\)/)
  return match ? Number(match[1]) : 1
}

function rgbOf(color: string): [number, number, number] {
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  if (!match) throw new Error(`not a color: ${color}`)
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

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

  it('makes the demand heat overlay vivid and hue-coded', () => {
    const low = layerOverlayFill('demand', 'residential_mid', 0.2, 1)
    const high = layerOverlayFill('demand', 'residential_mid', 1.35, 1)
    expect(alphaOf(high)).toBeGreaterThanOrEqual(0.55)
    const [lowR, lowG] = rgbOf(low)
    const [highR, highG] = rgbOf(high)
    expect(lowR).toBeGreaterThan(lowG) // low demand reads warm/red
    expect(highG).toBeGreaterThan(highR) // high demand reads green
  })

  it('makes the competition heat overlay vivid and hue-coded', () => {
    const calm = layerOverlayFill('competition', 'street', 1, 1)
    const crowded = layerOverlayFill('competition', 'street', 1, 0.2)
    expect(alphaOf(crowded)).toBeGreaterThanOrEqual(0.55)
    const [calmR, , calmB] = rgbOf(calm)
    const [hotR, hotG, hotB] = rgbOf(crowded)
    expect(calmB).toBeGreaterThan(calmR) // no rivals nearby reads cool
    expect(hotR).toBeGreaterThan(hotG) // crowded area reads red
    expect(hotR).toBeGreaterThan(hotB)
  })
})
