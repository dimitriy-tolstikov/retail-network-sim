import type { MapPosition } from '../types'

export function mapDistanceBetween(a: MapPosition, b: MapPosition): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

/** Evenly spread picks on a candidate set (maximin), starting near map center. */
export function pickMaximinPositions(
  candidates: MapPosition[],
  count: number,
  width: number,
  height: number,
): MapPosition[] {
  if (candidates.length === 0 || count <= 0) {
    return []
  }
  const cx = width / 2
  const cy = height / 2
  const picked: MapPosition[] = []

  const seedSpot = [...candidates].sort((a, b) => {
    const da = (a.x - cx) ** 2 + (a.y - cy) ** 2
    const db = (b.x - cx) ** 2 + (b.y - cy) ** 2
    return da - db
  })[0]!
  picked.push({ ...seedSpot })

  while (picked.length < count) {
    let bestSpot: MapPosition | null = null
    let bestMinDist = -1
    for (const spot of candidates) {
      if (picked.some((p) => p.x === spot.x && p.y === spot.y)) {
        continue
      }
      const minDist = picked.reduce(
        (min, anchor) => Math.min(min, mapDistanceBetween(spot, anchor)),
        Infinity,
      )
      if (minDist > bestMinDist) {
        bestMinDist = minDist
        bestSpot = spot
      }
    }
    if (!bestSpot || bestMinDist <= 0) {
      break
    }
    picked.push({ ...bestSpot })
  }

  return picked
}
