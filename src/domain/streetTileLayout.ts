import type { CityCellKind } from './types'

export type StreetTileVariant = 'intersection' | 'straight-x' | 'straight-y'

export interface StreetNeighborMask {
  west: boolean
  east: boolean
  north: boolean
  south: boolean
}

function isStreetKind(kind: CityCellKind): boolean {
  return kind === 'street'
}

export function classifyStreetTile(mask: StreetNeighborMask): StreetTileVariant {
  const { west, east, north, south } = mask
  const count = [west, east, north, south].filter(Boolean).length
  const alongX = west || east
  const alongY = north || south
  if (count >= 3 || (alongX && alongY)) {
    return 'intersection'
  }
  if (alongX && !alongY) {
    return 'straight-x'
  }
  if (alongY && !alongX) {
    return 'straight-y'
  }
  if (alongX) {
    return 'straight-x'
  }
  if (alongY) {
    return 'straight-y'
  }
  return 'intersection'
}

export function streetNeighborMaskAt(
  cells: readonly CityCellKind[],
  width: number,
  height: number,
  x: number,
  y: number,
): StreetNeighborMask {
  const kindAt = (ax: number, ay: number): CityCellKind => {
    if (ax < 0 || ay < 0 || ax >= width || ay >= height) {
      return 'void'
    }
    return cells[ay * width + ax] ?? 'void'
  }
  return {
    west: isStreetKind(kindAt(x - 1, y)),
    east: isStreetKind(kindAt(x + 1, y)),
    north: isStreetKind(kindAt(x, y - 1)),
    south: isStreetKind(kindAt(x, y + 1)),
  }
}

export function streetTileVariantAt(
  cells: readonly CityCellKind[],
  width: number,
  height: number,
  x: number,
  y: number,
): StreetTileVariant | null {
  const index = y * width + x
  const kind = cells[index]
  if (kind !== 'street') {
    return null
  }
  return classifyStreetTile(streetNeighborMaskAt(cells, width, height, x, y))
}

export function isStreetIntersectionAt(
  cells: readonly CityCellKind[],
  width: number,
  height: number,
  x: number,
  y: number,
): boolean {
  return streetTileVariantAt(cells, width, height, x, y) === 'intersection'
}

/**
 * Main avenue = street tile on a generation trunk (x % 5 column or y % 4 row)
 * forming a straight along that axis. Mirrors the road rules of cityLayout.
 */
export function isMainAvenueCell(
  kind: CityCellKind,
  kindAt: (x: number, y: number) => CityCellKind,
  x: number,
  y: number,
): boolean {
  if (kind !== 'street') {
    return false
  }
  const street = (ax: number, ay: number): boolean => kindAt(ax, ay) === 'street'
  if (x % 5 === 0 && street(x - 1, y) && street(x + 1, y)) {
    return true
  }
  return y % 4 === 2 && street(x, y - 1) && street(x, y + 1)
}

const ORTHO_DELTAS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
] as const

/** Orthogonal street intersections that share an edge (for layout validation). */
export function listAdjacentStreetIntersectionPairs(
  cells: readonly CityCellKind[],
  width: number,
  height: number,
): Array<[{ x: number; y: number }, { x: number; y: number }]> {
  const pairs: Array<[{ x: number; y: number }, { x: number; y: number }]> = []
  const seen = new Set<string>()

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isStreetIntersectionAt(cells, width, height, x, y)) {
        continue
      }
      for (const { dx, dy } of ORTHO_DELTAS) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
          continue
        }
        if (!isStreetIntersectionAt(cells, width, height, nx, ny)) {
          continue
        }
        const key =
          x < nx || (x === nx && y < ny) ? `${x},${y}|${nx},${ny}` : `${nx},${ny}|${x},${y}`
        if (seen.has(key)) {
          continue
        }
        seen.add(key)
        pairs.push([
          { x, y },
          { x: nx, y: ny },
        ])
      }
    }
  }

  return pairs
}
