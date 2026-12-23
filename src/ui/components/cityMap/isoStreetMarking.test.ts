import { describe, expect, it } from 'vitest'
import { isoLayout, isoCenterXY } from '../cityMapIsoLayout'
import {
  isoStreetLaneSegments,
  isoStreetLaneStraightX,
  isoStreetLaneStraightY,
  offsetIsoStreetLane,
} from './isoStreetMarking'

describe('isoStreetMarking', () => {
  const layout = isoLayout()
  const { w, d } = layout
  const { cx, cy } = isoCenterXY(3, 4, layout)

  it('draws straight-x along edge midpoints (diagonal), not through top/bottom vertices', () => {
    const seg = isoStreetLaneStraightX(cx, cy, w, d)
    expect(seg.y1).not.toBeCloseTo(cy)
    expect(seg.y2).not.toBeCloseTo(cy + 2 * d)
    expect(seg.x1).toBeCloseTo(cx - w / 2)
    expect(seg.x2).toBeCloseTo(cx + w / 2)
    const crossesCenterY = (seg.y1 + seg.y2) / 2
    expect(crossesCenterY).toBeCloseTo(cy + d)
  })

  it('draws straight-y along the other pair of edge midpoints', () => {
    const seg = isoStreetLaneStraightY(cx, cy, w, d)
    expect(seg.x1).toBeCloseTo(cx + w / 2)
    expect(seg.x2).toBeCloseTo(cx - w / 2)
    expect((seg.y1 + seg.y2) / 2).toBeCloseTo(cy + d)
  })

  it('meets the same point on shared edge with x neighbor', () => {
    const here = isoStreetLaneStraightX(cx, cy, w, d)
    const east = isoCenterXY(4, 4, layout)
    const neighbor = isoStreetLaneStraightX(east.cx, east.cy, w, d)
    expect(here.x2).toBeCloseTo(neighbor.x1)
    expect(here.y2).toBeCloseTo(neighbor.y1)
  })

  it('intersection uses both diagonals', () => {
    const segs = isoStreetLaneSegments(cx, cy, w, d, 'intersection')
    expect(segs).toHaveLength(2)
  })

  it('offsets parallel lines for double marking', () => {
    const base = isoStreetLaneStraightX(cx, cy, w, d)
    const shifted = offsetIsoStreetLane(base, 0.4)
    const dBase = Math.hypot(base.x2 - base.x1, base.y2 - base.y1)
    const dShift = Math.hypot(shifted.x2 - shifted.x1, shifted.y2 - shifted.y1)
    expect(dShift).toBeCloseTo(dBase)
  })
})
