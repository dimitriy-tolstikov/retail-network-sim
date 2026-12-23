import type { StreetTileVariant } from './streetTileVariant'

export interface IsoStreetLaneSegment {
  x1: number
  y1: number
  x2: number
  y2: number
}

/**
 * Lane centerline along grid ±x: mid of left–top edge → mid of right–bottom edge
 * (isometric “straight” along the x axis).
 */
export function isoStreetLaneStraightX(
  cx: number,
  cy: number,
  w: number,
  d: number,
): IsoStreetLaneSegment {
  return {
    x1: cx - w / 2,
    y1: cy + d / 2,
    x2: cx + w / 2,
    y2: cy + 3 * (d / 2),
  }
}

/**
 * Lane centerline along grid ±y: mid of top–right edge → mid of bottom–left edge.
 */
export function isoStreetLaneStraightY(
  cx: number,
  cy: number,
  w: number,
  d: number,
): IsoStreetLaneSegment {
  return {
    x1: cx + w / 2,
    y1: cy + d / 2,
    x2: cx - w / 2,
    y2: cy + 3 * (d / 2),
  }
}

export function isoStreetLaneSegments(
  cx: number,
  cy: number,
  w: number,
  d: number,
  variant: StreetTileVariant,
): IsoStreetLaneSegment[] {
  switch (variant) {
    case 'straight-x':
      return [isoStreetLaneStraightX(cx, cy, w, d)]
    case 'straight-y':
      return [isoStreetLaneStraightY(cx, cy, w, d)]
    case 'intersection':
      return [isoStreetLaneStraightX(cx, cy, w, d), isoStreetLaneStraightY(cx, cy, w, d)]
    default:
      return []
  }
}

/** Parallel offset for double center line (main avenue). */
export function offsetIsoStreetLane(
  seg: IsoStreetLaneSegment,
  offset: number,
): IsoStreetLaneSegment {
  const dx = seg.x2 - seg.x1
  const dy = seg.y2 - seg.y1
  const len = Math.hypot(dx, dy) || 1
  const px = (-dy / len) * offset
  const py = (dx / len) * offset
  return {
    x1: seg.x1 + px,
    y1: seg.y1 + py,
    x2: seg.x2 + px,
    y2: seg.y2 + py,
  }
}

export function isoStreetLanePoints(seg: IsoStreetLaneSegment): string {
  return `${seg.x1},${seg.y1} ${seg.x2},${seg.y2}`
}
