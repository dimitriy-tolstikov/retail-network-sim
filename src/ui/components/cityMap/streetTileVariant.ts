import type { CityCellKind } from '@/domain'
import {
  classifyStreetTile as domainClassifyStreetTile,
  type StreetNeighborMask,
  type StreetTileVariant,
} from '@/domain/streetTileLayout'

export type { StreetNeighborMask, StreetTileVariant }
export { domainClassifyStreetTile as classifyStreetTile }

export function streetNeighborMask(
  kindAt: (x: number, y: number) => CityCellKind,
  x: number,
  y: number,
): StreetNeighborMask {
  return {
    west: kindAt(x - 1, y) === 'street',
    east: kindAt(x + 1, y) === 'street',
    north: kindAt(x, y - 1) === 'street',
    south: kindAt(x, y + 1) === 'street',
  }
}
