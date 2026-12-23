import type { AutomationUnlockId } from '@/domain/automationUnlockCatalog'
import { titleCompare } from './adjacency'

type LayerOrders = Map<number, AutomationUnlockId[]>

function indexMap(order: AutomationUnlockId[]): Map<AutomationUnlockId, number> {
  return new Map(order.map((id, index) => [id, index]))
}

function countLayerCrossings(
  upper: AutomationUnlockId[],
  lower: AutomationUnlockId[],
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
): number {
  const upperIndex = indexMap(upper)
  const lowerIndex = indexMap(lower)
  const pairs: Array<[number, number]> = []

  for (const child of lower) {
    for (const parent of parentsOf.get(child) ?? []) {
      const ui = upperIndex.get(parent)
      const li = lowerIndex.get(child)
      if (ui === undefined || li === undefined) continue
      pairs.push([ui, li])
    }
  }

  let crossings = 0
  for (let i = 0; i < pairs.length; i += 1) {
    for (let j = i + 1; j < pairs.length; j += 1) {
      const [a1, b1] = pairs[i]!
      const [a2, b2] = pairs[j]!
      if ((a1 - a2) * (b1 - b2) < 0) crossings += 1
    }
  }
  return crossings
}

function countAllCrossings(
  orders: LayerOrders,
  layers: number[],
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
): number {
  let total = 0
  for (let index = 0; index < layers.length - 1; index += 1) {
    const upperLayer = layers[index]!
    const lowerLayer = layers[index + 1]!
    total += countLayerCrossings(orders.get(upperLayer)!, orders.get(lowerLayer)!, parentsOf)
  }
  return total
}

function barycenterReorder(
  movable: AutomationUnlockId[],
  fixed: AutomationUnlockId[],
  neighborsOf: (id: AutomationUnlockId) => AutomationUnlockId[],
): AutomationUnlockId[] {
  const fixedIndex = indexMap(fixed)
  return [...movable].sort((a, b) => {
    const aNeighbors = neighborsOf(a)
      .map((id) => fixedIndex.get(id))
      .filter((value): value is number => value !== undefined)
    const bNeighbors = neighborsOf(b)
      .map((id) => fixedIndex.get(id))
      .filter((value): value is number => value !== undefined)
    const aBar =
      aNeighbors.length > 0 ? aNeighbors.reduce((s, n) => s + n, 0) / aNeighbors.length : -1
    const bBar =
      bNeighbors.length > 0 ? bNeighbors.reduce((s, n) => s + n, 0) / bNeighbors.length : -1
    if (aBar !== bBar) return aBar - bBar
    return titleCompare(a, b)
  })
}

function improveOrdersBySwaps(
  orders: LayerOrders,
  layers: number[],
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
): boolean {
  let improved = false
  for (const layer of layers) {
    if (layer === 0) continue
    const ids = orders.get(layer)!
    let bestScore = countAllCrossings(orders, layers, parentsOf)
    let bestI = -1
    let bestJ = -1
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const tmp = ids[i]!
        ids[i] = ids[j]!
        ids[j] = tmp
        const score = countAllCrossings(orders, layers, parentsOf)
        if (score < bestScore) {
          bestScore = score
          bestI = i
          bestJ = j
        }
        ids[j] = ids[i]!
        ids[i] = tmp
      }
    }
    if (bestI >= 0) {
      const tmp = ids[bestI]!
      ids[bestI] = ids[bestJ]!
      ids[bestJ] = tmp
      improved = true
    }
  }
  return improved
}

function permutationsOf<T>(items: T[]): T[][] {
  if (items.length <= 1) return [[...items]]
  const result: T[][] = []
  for (let index = 0; index < items.length; index += 1) {
    const head = items[index]!
    const rest = items.filter((_, i) => i !== index)
    for (const tail of permutationsOf(rest)) result.push([head, ...tail])
  }
  return result
}

/** Exact layer order for small layers (n ≤ 7); graph is tiny enough. */
function exhaustiveImproveLayer(
  layer: number,
  orders: LayerOrders,
  layers: number[],
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
): void {
  const ids = orders.get(layer)
  if (!ids || ids.length < 2 || ids.length > 7) return
  let best = [...ids]
  let bestScore = countAllCrossings(orders, layers, parentsOf)
  for (const perm of permutationsOf(ids)) {
    orders.set(layer, perm)
    const score = countAllCrossings(orders, layers, parentsOf)
    if (score < bestScore) {
      bestScore = score
      best = [...perm]
    }
  }
  orders.set(layer, best)
}

/**
 * Reorder nodes inside each depth layer (order is free) for fewer crossings.
 * Sugiyama barycenter sweeps across several seeds, then pairwise swap polish.
 */
export function minimizeCrossings(
  byLayer: Map<number, AutomationUnlockId[]>,
  parentsOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
  childrenOf: Map<AutomationUnlockId, AutomationUnlockId[]>,
): LayerOrders {
  const layers = [...byLayer.keys()].sort((a, b) => a - b)
  const seeds: AutomationUnlockId[][] = [
    [...byLayer.get(0)!].sort(titleCompare),
    [...byLayer.get(0)!].sort((a, b) => titleCompare(b, a)),
  ]

  const curated = ['onec-core'] as AutomationUnlockId[]
  const rest = byLayer
    .get(0)!
    .filter((id) => id !== 'onec-core')
    .sort(titleCompare)
  seeds.push([...curated, ...rest])

  let best: LayerOrders | null = null
  let bestScore = Number.POSITIVE_INFINITY

  for (const seed of seeds) {
    const orders: LayerOrders = new Map()
    orders.set(0, [...seed])
    for (const layer of layers) {
      if (layer === 0) continue
      orders.set(layer, [...byLayer.get(layer)!])
    }

    for (let pass = 0; pass < 8; pass += 1) {
      for (let index = 1; index < layers.length; index += 1) {
        const layer = layers[index]!
        const prev = layers[index - 1]!
        orders.set(
          layer,
          barycenterReorder(orders.get(layer)!, orders.get(prev)!, (id) => parentsOf.get(id) ?? []),
        )
      }
      for (let index = layers.length - 2; index >= 0; index -= 1) {
        const layer = layers[index]!
        const next = layers[index + 1]!
        orders.set(
          layer,
          barycenterReorder(
            orders.get(layer)!,
            orders.get(next)!,
            (id) => childrenOf.get(id) ?? [],
          ),
        )
      }
    }

    for (let round = 0; round < 12; round += 1) {
      if (!improveOrdersBySwaps(orders, layers, parentsOf)) break
    }
    // Exact search on compact layers after the heuristic polish.
    for (const layer of [...layers].reverse()) {
      exhaustiveImproveLayer(layer, orders, layers, parentsOf)
    }
    for (let round = 0; round < 8; round += 1) {
      if (!improveOrdersBySwaps(orders, layers, parentsOf)) break
    }

    const score = countAllCrossings(orders, layers, parentsOf)
    if (score < bestScore) {
      bestScore = score
      best = new Map([...orders.entries()].map(([layer, ids]) => [layer, [...ids]]))
    }
  }

  return best ?? new Map([...byLayer.entries()].map(([layer, ids]) => [layer, [...ids]]))
}
