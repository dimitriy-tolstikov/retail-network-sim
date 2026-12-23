import { describe, expect, it } from 'vitest'
import { getCityMap } from '@/domain'
import { createTestSimulation } from '@/test/fixtures'
import { buildCityMapScene, buildOccupantGrid } from './buildCityMapScene'
import { isoCellsByDepth } from '../cityMapIsoLayout'

describe('buildCityMapScene', () => {
  it('marks avenues only on generation trunk streets', () => {
    const state = createTestSimulation()
    const cityMap = getCityMap(state)
    const scene = buildCityMapScene(
      state,
      cityMap,
      'districts',
      buildOccupantGrid(state, cityMap),
      isoCellsByDepth(cityMap.width, cityMap.height),
    )
    const streets = scene.cells.filter((c) => c.kind === 'street')
    expect(streets.length).toBeGreaterThan(0)
    for (const cell of streets) {
      const onTrunk = cell.x % 5 === 0 || cell.y % 4 === 2
      if (cell.isMainAvenue) {
        expect(onTrunk).toBe(true)
      }
    }
    expect(streets.some((c) => c.isMainAvenue)).toBe(true)
  })
})
