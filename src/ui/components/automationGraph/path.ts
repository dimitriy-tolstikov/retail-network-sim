import { UPGRADE_WIRE_PITCH } from './constants'
import type { OrthoSeg, PathPoint } from './types'

export function pathToD(points: PathPoint[]): string {
  if (points.length === 0) return ''
  const [first, ...rest] = points
  return [`M ${first!.x} ${first!.y}`, ...rest.map((point) => `L ${point.x} ${point.y}`)].join(' ')
}

export function simplifyPoints(points: PathPoint[]): PathPoint[] {
  if (points.length <= 2) return points
  const result: PathPoint[] = [points[0]!]
  for (let index = 1; index < points.length - 1; index += 1) {
    const prev = result[result.length - 1]!
    const cur = points[index]!
    const next = points[index + 1]!
    const collinear =
      (Math.abs(prev.x - cur.x) < 0.5 && Math.abs(cur.x - next.x) < 0.5) ||
      (Math.abs(prev.y - cur.y) < 0.5 && Math.abs(cur.y - next.y) < 0.5)
    if (!collinear) result.push(cur)
  }
  result.push(points[points.length - 1]!)
  return result
}

/** Split any accidental diagonal into a horizontal + vertical elbow. */
export function enforceOrthogonalPath(points: PathPoint[]): PathPoint[] {
  if (points.length < 2) return points
  const out: PathPoint[] = [points[0]!]
  for (let index = 1; index < points.length; index += 1) {
    const prev = out[out.length - 1]!
    const cur = points[index]!
    const vertical = Math.abs(prev.x - cur.x) < 0.5
    const horizontal = Math.abs(prev.y - cur.y) < 0.5
    if (vertical || horizontal) {
      out.push(cur)
      continue
    }
    out.push({ x: cur.x, y: prev.y })
    out.push(cur)
  }
  return simplifyPoints(out)
}

export function segmentsOfPoints(points: PathPoint[]): OrthoSeg[] {
  const segments: OrthoSeg[] = []
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1]!
    const b = points[index]!
    if (Math.hypot(a.x - b.x, a.y - b.y) < 3) continue
    segments.push({
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      vertical: Math.abs(a.x - b.x) < 0.5,
    })
  }
  return segments
}

/** Interior orthogonal crossing (T-joints at shared endpoints do not count). */
export function segmentsCrossInterior(a: OrthoSeg, b: OrthoSeg): boolean {
  if (a.vertical === b.vertical) return false
  const vertical = a.vertical ? a : b
  const horizontal = a.vertical ? b : a
  const x = vertical.x1
  const y = horizontal.y1
  const yMin = Math.min(vertical.y1, vertical.y2)
  const yMax = Math.max(vertical.y1, vertical.y2)
  const xMin = Math.min(horizontal.x1, horizontal.x2)
  const xMax = Math.max(horizontal.x1, horizontal.x2)
  return x > xMin + 1 && x < xMax - 1 && y > yMin + 1 && y < yMax - 1
}

export function segmentsOverlapParallel(a: OrthoSeg, b: OrthoSeg): boolean {
  if (a.vertical !== b.vertical) return false
  const pitch = UPGRADE_WIRE_PITCH - 0.5
  if (a.vertical) {
    if (Math.abs(a.x1 - b.x1) >= pitch) return false
    return (
      Math.min(Math.max(a.y1, a.y2), Math.max(b.y1, b.y2)) -
        Math.max(Math.min(a.y1, a.y2), Math.min(b.y1, b.y2)) >=
      10
    )
  }
  if (Math.abs(a.y1 - b.y1) >= pitch) return false
  return (
    Math.min(Math.max(a.x1, a.x2), Math.max(b.x1, b.x2)) -
      Math.max(Math.min(a.x1, a.x2), Math.min(b.x1, b.x2)) >=
    10
  )
}

export function pathLength(points: PathPoint[]): number {
  let length = 0
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1]!
    const b = points[index]!
    length += Math.hypot(a.x - b.x, a.y - b.y)
  }
  return length
}
