import { describe, expect, it } from 'vitest'
import { AUTOMATION_UNLOCKS, type AutomationUnlockId } from './automationUnlockCatalog'

const PURCHASABLE = AUTOMATION_UNLOCKS.filter((def) => def.purchasable)
const PURCHASABLE_SET = new Set(PURCHASABLE.map((def) => def.id))

function purchasableRequires(id: AutomationUnlockId): AutomationUnlockId[] {
  const def = PURCHASABLE.find((item) => item.id === id)
  return def?.requires.filter((req) => PURCHASABLE_SET.has(req)) ?? []
}

function computeLayer(id: AutomationUnlockId, cache: Map<AutomationUnlockId, number>): number {
  const cached = cache.get(id)
  if (cached !== undefined) return cached
  const reqs = purchasableRequires(id)
  if (reqs.length === 0) {
    cache.set(id, 0)
    return 0
  }
  const layer = 1 + Math.max(...reqs.map((req) => computeLayer(req, cache)))
  cache.set(id, layer)
  return layer
}

describe('AUTOMATION_UNLOCKS graph', () => {
  it('keeps a compact purchasable tree for layout', () => {
    expect(PURCHASABLE.length).toBeLessThanOrEqual(21)
    expect(PURCHASABLE.some((def) => def.id === 'onec-core')).toBe(true)
    expect(PURCHASABLE.find((def) => def.id === 'onec-core')?.title).toContain('1С')
  })

  it('uses at most one parent and two nodes per depth layer', () => {
    const byLayer = new Map<number, AutomationUnlockId[]>()
    const cache = new Map<AutomationUnlockId, number>()

    for (const def of PURCHASABLE) {
      const layer = computeLayer(def.id, cache)
      const bucket = byLayer.get(layer) ?? []
      bucket.push(def.id)
      byLayer.set(layer, bucket)
      expect(purchasableRequires(def.id).length).toBeLessThanOrEqual(1)
    }

    for (const [, ids] of byLayer) {
      expect(ids.length).toBeLessThanOrEqual(2)
    }
  })

  it('only connects adjacent depth layers', () => {
    const cache = new Map<AutomationUnlockId, number>()
    for (const def of PURCHASABLE) {
      const childLayer = computeLayer(def.id, cache)
      for (const parent of purchasableRequires(def.id)) {
        expect(childLayer - computeLayer(parent, cache)).toBe(1)
      }
    }
  })
})
