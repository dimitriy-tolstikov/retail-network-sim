import { describe, expect, it } from 'vitest'
import { getCityCellKind, getCityMap } from '@/domain'
import { createTestSimulation } from '@/test/fixtures'
import {
  COMPETITOR_TAG_H,
  COMPETITOR_TAG_W,
  computeIsoInitialViewBox,
  expandViewBox,
  isoBlockStyle,
  isoCellsByDepth,
  isoCenterXY,
  isoBuildingLeaderTarget,
  isoBuildingPlatformCenter,
  isoBuildingTopPolygon,
  isoFootprintPoints,
  ISO_HOVER_CARD_BUILDING_LIFT,
  isoHoverCardLiftCssPx,
  isoLayout,
  isoStackHeight,
  isoTileMetrics,
  competitorLabelLeaderStart,
  competitorLabelTagWidth,
  layoutCompetitorLabels,
  clampPannedViewBox,
  type ViewBox,
} from './cityMapIsoLayout'

describe('cityMapIsoLayout', () => {
  it('clamps pan so part of the city stays visible', () => {
    const init: ViewBox = { x: 0, y: 0, w: 400, h: 300 }
    // Pan far right: view must keep at least the required overlap with init.
    const far = clampPannedViewBox({ x: 5000, y: -3000, w: 400, h: 300 }, init)
    expect(far.w).toBeCloseTo(400)
    expect(far.x).toBeLessThanOrEqual(init.x + init.w - 0.3 * init.w + 1e-9)
    expect(far.y).toBeGreaterThanOrEqual(init.y + 0.3 * init.h - 300 + -1e-9)
    // Within bounds: unchanged.
    const near = clampPannedViewBox({ x: 50, y: 20, w: 400, h: 300 }, init)
    expect(near).toEqual({ x: 50, y: 20, w: 400, h: 300 })
  })

  it('orders cells back-to-front by x+y depth', () => {
    const cells = isoCellsByDepth(3, 3)
    expect(cells[0]).toEqual({ x: 0, y: 0 })
    expect(cells[cells.length - 1]).toEqual({ x: 2, y: 2 })
    const sums = cells.map((c) => c.x + c.y)
    for (let i = 1; i < sums.length; i += 1) {
      expect(sums[i]!).toBeGreaterThanOrEqual(sums[i - 1]!)
    }
  })

  it('places grid neighbors in isometric step pattern', () => {
    const layout = isoLayout()
    const a = isoCenterXY(0, 0, layout)
    const b = isoCenterXY(1, 0, layout)
    const c = isoCenterXY(0, 1, layout)
    expect(b.cx).toBeGreaterThan(a.cx)
    expect(c.cx).toBeLessThan(a.cx)
    expect(b.cy).toBeGreaterThan(a.cy)
    expect(c.cy).toBeGreaterThan(a.cy)
  })

  it('uses gold faces for vacant commercial and orange for rivals', () => {
    const vacant = isoBlockStyle('commercial', 'vacant')
    const rival = isoBlockStyle('commercial', 'competitor')
    expect(vacant.building?.left).toBe('#ca8a04')
    expect(rival.building?.left).toBe('#fb923c')
  })

  it('scales hover-card lift with viewBox zoom (2× building height in user units)', () => {
    const bh = isoStackHeight(isoBlockStyle('commercial', 'vacant'))
    const hostH = 400
    const zoomedOut = isoHoverCardLiftCssPx(bh, 200, hostH)
    const zoomedIn = isoHoverCardLiftCssPx(bh, 100, hostH)
    expect(zoomedOut).toBeCloseTo((ISO_HOVER_CARD_BUILDING_LIFT * bh * hostH) / 200)
    expect(zoomedIn).toBeCloseTo(zoomedOut * 2)
  })

  it('computes a positive viewBox for the default city map', () => {
    const state = createTestSimulation()
    const cityMap = getCityMap(state)
    const vb = computeIsoInitialViewBox(cityMap.width, cityMap.height, (x, y) =>
      getCityCellKind(cityMap, { x, y }),
    )
    expect(vb.w).toBeGreaterThan(100)
    expect(vb.h).toBeGreaterThan(100)
    expect(Number.isFinite(vb.x)).toBe(true)
    expect(Number.isFinite(vb.y)).toBe(true)
  })

  it('zooms initial viewBox out from tight bounds', () => {
    const tight = { x: 10, y: 20, w: 200, h: 100 }
    const out = expandViewBox(tight, 1.1)
    expect(out.w).toBeCloseTo(220)
    expect(out.h).toBeCloseTo(110)
    expect(out.x).toBeCloseTo(10 - 10)
    expect(out.y).toBeCloseTo(20 - 5)
  })

  it('separates overlapping competitor labels', () => {
    const placements = layoutCompetitorLabels([
      { id: 'a', anchorX: 100, anchorY: 80 },
      { id: 'b', anchorX: 103, anchorY: 81 },
    ])
    expect(placements).toHaveLength(2)
    const rect = (p: (typeof placements)[number]) => ({
      x: p.labelX,
      y: p.labelY,
      w: p.tagW,
      h: p.tagH,
    })
    const a = rect(placements[0]!)
    const b = rect(placements[1]!)
    const gap = 3
    const separated =
      a.x + a.w + gap <= b.x ||
      b.x + b.w + gap <= a.x ||
      a.y + a.h + gap <= b.y ||
      b.y + b.h + gap <= a.y
    expect(separated).toBe(true)
    expect(placements.some((p) => p.offsetX !== 0 || p.offsetY !== 0)).toBe(true)
  })

  it('aims leader at building target below the label anchor slot', () => {
    const placements = layoutCompetitorLabels([
      { id: 'a', anchorX: 100, anchorY: 40, targetX: 100, targetY: 68 },
    ])
    expect(placements[0]!.leaderToX).toBe(100)
    expect(placements[0]!.leaderToY).toBe(68)
    expect(placements[0]!.leaderToY).toBeGreaterThan(placements[0]!.anchorY)
  })

  it('uses center of commercial building top for leader target', () => {
    const layout = isoLayout()
    const { cx, cy } = isoCenterXY(3, 4, layout)
    const building = isoBlockStyle('commercial', 'competitor').building!
    const target = isoBuildingLeaderTarget(cx, cy, layout, building)
    expect(target.x).toBe(cx)
    expect(target.y).toBeCloseTo(cy - building.bh + layout.d)
  })

  it('centers building footprint on the tile diamond', () => {
    const layout = isoLayout()
    const { cx, cy } = isoCenterXY(2, 3, layout)
    const building = isoBlockStyle('residential_mid').building!
    const { cy: by } = isoBuildingPlatformCenter(cx, cy, layout, building.inset)
    const bd = layout.d * building.inset
    expect(by + bd).toBeCloseTo(cy + layout.d)
  })

  it('inscribes building roof diamond with equal margin on all tile sides', () => {
    const layout = isoLayout()
    const { cx, cy } = isoCenterXY(4, 2, layout)
    const building = isoBlockStyle('commercial', 'vacant').building!
    const { d, w } = isoTileMetrics(layout)
    const inset = building.inset
    const marginY = d * (1 - inset)
    const marginX = w * (1 - inset)
    const roof = isoBuildingTopPolygon(cx, cy, layout, building)
    const tileTopY = cy
    const tileBottomY = cy + 2 * d
    const roofTopY = cy + d * (1 - inset) - building.bh
    const roofBottomY = roofTopY + 2 * d * inset
    expect(roof).toContain(`${cx},${roofTopY}`)
    expect(tileTopY + marginY).toBeCloseTo(roofTopY + building.bh)
    expect(tileBottomY - marginY).toBeCloseTo(roofBottomY + building.bh)
    expect(cx + w - marginX).toBeCloseTo(cx + w * inset)
    expect(cx - w + marginX).toBeCloseTo(cx - w * inset)
  })

  it('uses full tile footprint for cell hit testing, not only the roof', () => {
    const layout = isoLayout()
    const { cx, cy } = isoCenterXY(1, 1, layout)
    const building = isoBlockStyle('residential_high').building!
    const footprint = isoFootprintPoints(cx, cy, layout)
    const roof = isoBuildingTopPolygon(cx, cy, layout, building)
    expect(footprint).not.toEqual(roof)
  })

  it('widens competitor tags for long store titles', () => {
    const short = competitorLabelTagWidth('М-1')
    const long = competitorLabelTagWidth('Магазин «Северный продукт»')
    expect(long).toBeGreaterThan(short)
  })

  it('starts leader on the shifted label edge toward the building', () => {
    const labelX = 80
    const labelY = 50
    const anchorX = 100
    const anchorY = 80
    const start = competitorLabelLeaderStart(
      labelX,
      labelY,
      COMPETITOR_TAG_W,
      COMPETITOR_TAG_H,
      anchorX,
      anchorY,
    )
    expect(start.x).toBeGreaterThanOrEqual(labelX)
    expect(start.x).toBeLessThanOrEqual(labelX + COMPETITOR_TAG_W)
    expect(start.y).toBeGreaterThanOrEqual(labelY)
    expect(start.y).toBeLessThanOrEqual(labelY + COMPETITOR_TAG_H)
    const cx = labelX + COMPETITOR_TAG_W / 2
    const cy = labelY + COMPETITOR_TAG_H / 2
    const onEdge =
      Math.abs(start.x - labelX) < 0.01 ||
      Math.abs(start.x - (labelX + COMPETITOR_TAG_W)) < 0.01 ||
      Math.abs(start.y - labelY) < 0.01 ||
      Math.abs(start.y - (labelY + COMPETITOR_TAG_H)) < 0.01
    expect(onEdge).toBe(true)
    const toAnchorDx = anchorX - start.x
    const toAnchorDy = anchorY - start.y
    const outwardDx = start.x - cx
    const outwardDy = start.y - cy
    expect(toAnchorDx * outwardDx + toAnchorDy * outwardDy).toBeGreaterThan(0)
  })
})
