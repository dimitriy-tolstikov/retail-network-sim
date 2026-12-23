import type { CityCellKind, CityMapState, MapPosition } from '../types'
import {
  DISTRICT_LABEL_MIN_CELLS,
  DISTRICT_LABEL_MIN_DISTANCE,
  DISTRICT_ZONE_LABELS,
} from './constants'
import { mapDistanceBetween } from './positions'
import { adjacentPositions, getCityCellKind } from './queries'

export interface CityDistrictLabel {
  label: string
  position: MapPosition
}

/** Connected clusters of one cell kind (4-neighborhood). */
function clustersOfKind(cityMap: CityMapState, kind: CityCellKind): MapPosition[][] {
  const seen = new Set<string>()
  const clusters: MapPosition[][] = []
  for (let y = 0; y < cityMap.height; y += 1) {
    for (let x = 0; x < cityMap.width; x += 1) {
      if (getCityCellKind(cityMap, { x, y }) !== kind || seen.has(`${x},${y}`)) continue
      const cluster: MapPosition[] = []
      const stack: MapPosition[] = [{ x, y }]
      seen.add(`${x},${y}`)
      while (stack.length > 0) {
        const pos = stack.pop()!
        cluster.push(pos)
        for (const next of adjacentPositions(pos, cityMap)) {
          if (getCityCellKind(cityMap, next) !== kind) continue
          const key = `${next.x},${next.y}`
          if (seen.has(key)) continue
          seen.add(key)
          stack.push(next)
        }
      }
      clusters.push(cluster)
    }
  }
  return clusters
}

/**
 * District labels, never closer to each other than DISTRICT_LABEL_MIN_DISTANCE.
 * Uses stored district centers when the map has them; falls back to residential
 * clusters for legacy saves.
 */
export function listCityDistrictLabels(cityMap: CityMapState): CityDistrictLabel[] {
  const candidates: Array<CityDistrictLabel & { size: number }> = []
  if (cityMap.districts && cityMap.districts.length > 0) {
    for (const district of cityMap.districts) {
      candidates.push({
        label: DISTRICT_ZONE_LABELS[district.zone],
        position: { ...district.position },
        size: 1,
      })
    }
  } else {
    const groups: Array<{ kind: CityCellKind; label: string }> = [
      { kind: 'residential_high', label: 'Центр' },
      { kind: 'residential_mid', label: 'Спальный пояс' },
      { kind: 'residential_low', label: 'Окраины' },
    ]
    for (const group of groups) {
      for (const cluster of clustersOfKind(cityMap, group.kind)) {
        if (cluster.length < DISTRICT_LABEL_MIN_CELLS) continue
        let sx = 0
        let sy = 0
        for (const c of cluster) {
          sx += c.x
          sy += c.y
        }
        candidates.push({
          label: group.label,
          position: {
            x: Math.round(sx / cluster.length),
            y: Math.round(sy / cluster.length),
          },
          size: cluster.length,
        })
      }
    }
    candidates.sort((a, b) => b.size - a.size)
  }
  const out: CityDistrictLabel[] = []
  for (const candidate of candidates) {
    // One label per kind: repeated "Центр" badges read as a bug.
    if (out.some((label) => label.label === candidate.label)) continue
    const tooClose = out.some(
      (label) =>
        mapDistanceBetween(label.position, candidate.position) < DISTRICT_LABEL_MIN_DISTANCE,
    )
    if (!tooClose) {
      out.push({ label: candidate.label, position: candidate.position })
    }
  }
  return out
}
