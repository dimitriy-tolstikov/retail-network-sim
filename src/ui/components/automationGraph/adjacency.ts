import {
  AUTOMATION_UNLOCKS,
  getUnlockDef,
  type AutomationUnlockId,
} from '@/domain/automationUnlockCatalog'

export const PURCHASABLE_IDS = AUTOMATION_UNLOCKS.filter((def) => def.purchasable).map(
  (def) => def.id,
)
const PURCHASABLE_SET = new Set(PURCHASABLE_IDS)

function purchasableRequires(id: AutomationUnlockId): AutomationUnlockId[] {
  const def = getUnlockDef(id)
  if (!def) return []
  return def.requires.filter((req) => PURCHASABLE_SET.has(req))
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

export function titleCompare(a: AutomationUnlockId, b: AutomationUnlockId): number {
  return (getUnlockDef(a)?.title ?? a).localeCompare(getUnlockDef(b)?.title ?? '', 'ru')
}

export function buildAdjacency(): {
  childrenOf: Map<AutomationUnlockId, AutomationUnlockId[]>
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>
  layerOf: Map<AutomationUnlockId, number>
  byLayer: Map<number, AutomationUnlockId[]>
} {
  const layerOf = new Map<AutomationUnlockId, number>()
  const byLayer = new Map<number, AutomationUnlockId[]>()
  const childrenOf = new Map<AutomationUnlockId, AutomationUnlockId[]>()
  const parentsOf = new Map<AutomationUnlockId, AutomationUnlockId[]>()

  for (const id of PURCHASABLE_IDS) {
    const layer = computeLayer(id, layerOf)
    const bucket = byLayer.get(layer) ?? []
    bucket.push(id)
    byLayer.set(layer, bucket)
    parentsOf.set(id, purchasableRequires(id))
    childrenOf.set(id, [])
  }

  for (const id of PURCHASABLE_IDS) {
    for (const parentId of parentsOf.get(id) ?? []) {
      childrenOf.get(parentId)!.push(id)
    }
  }

  for (const ids of byLayer.values()) {
    ids.sort(titleCompare)
  }

  return { childrenOf, parentsOf, layerOf, byLayer }
}
