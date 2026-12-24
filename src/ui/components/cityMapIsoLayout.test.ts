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
  isoBuildingHitPoints,
  isoBuildingTopPolygon,
  isoFootprintPoints,
  isoLayout,
  isoTileMetrics,
  competitorLabelLeaderStart,
  competitorLabelTagWidth,
  districtLabelWidth,
  layoutCompetitorLabels,
  layoutDistrictLabels,
  layoutPlayerLabels,
  clampPannedViewBox,
  PAN_OVERSCROLL_RATIO,
  zoomViewBoxAtPoint,
  type ViewBox,
} from './cityMapIsoLayout'

describe('cityMapIsoLayout', () => {
  it('allows panning at the initial framing instead of pinning it', () => {
    const init: ViewBox = { x: 0, y: 0, w: 400, h: 300 }
    // Same size as the frame: strict containment would leave no room to move,
    // so the map felt frozen until the user zoomed in.
    const nudged = clampPannedViewBox({ x: 10, y: 5, w: 400, h: 300 }, init)
    expect(nudged).toEqual({ x: 10, y: 5, w: 400, h: 300 })
  })

  it('keeps a zoomed-in view pannable across the whole city frame', () => {
    const init: ViewBox = { x: 0, y: 0, w: 400, h: 300 }
    // Max zoom-in (35% of the initial frame) used to pin the view to one corner.
    const zoomed = { w: 140, h: 105 }
    const slackX = zoomed.w * PAN_OVERSCROLL_RATIO
    const slackY = zoomed.h * PAN_OVERSCROLL_RATIO
    const left = clampPannedViewBox({ ...zoomed, x: -5000, y: -5000 }, init)
    const right = clampPannedViewBox({ ...zoomed, x: 5000, y: 5000 }, init)
    expect(left.x).toBeCloseTo(init.x - slackX)
    expect(left.y).toBeCloseTo(init.y - slackY)
    expect(right.x).toBeCloseTo(init.x + init.w - zoomed.w + slackX)
    expect(right.y).toBeCloseTo(init.y + init.h - zoomed.h + slackY)
    expect(right.x).toBeGreaterThan(left.x)
    expect(right.y).toBeGreaterThan(left.y)
    // In the middle of the allowed range the pan is untouched.
    const mid = clampPannedViewBox({ ...zoomed, x: 50, y: 20 }, init)
    expect(mid).toEqual({ x: 50, y: 20, ...zoomed })
  })

  it('keeps the initial framing inside the view when zoomed out', () => {
    const init: ViewBox = { x: 0, y: 0, w: 400, h: 300 }
    const out = { w: 1200, h: 900 }
    const bottomRight = clampPannedViewBox({ ...out, x: 5000, y: 5000 }, init)
    expect(bottomRight.x).toBeCloseTo(init.x)
    expect(bottomRight.y).toBeCloseTo(init.y)
    const topLeft = clampPannedViewBox({ ...out, x: -5000, y: -5000 }, init)
    expect(topLeft.x).toBeCloseTo(init.x + init.w - out.w)
    expect(topLeft.y).toBeCloseTo(init.y + init.h - out.h)
  })

  it('clamps zoom-out so a panned view cannot leave the city frame', () => {
    const init: ViewBox = { x: 0, y: 0, w: 400, h: 300 }
    const panned = { x: 260, y: 195, w: 140, h: 105 }
    const out = zoomViewBoxAtPoint(panned, init, 4, 0, 0)
    expect(out.w).toBeCloseTo(560)
    expect(out.x).toBeCloseTo(0)
    expect(out.y).toBeCloseTo(0)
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

  it('moves competitor labels away from district and player obstacles', () => {
    const obstacle = { x: 90, y: 70, w: 30, h: 10 }
    const placements = layoutCompetitorLabels([{ id: 'a', anchorX: 105, anchorY: 80 }], {
      obstacles: [obstacle],
    })
    const rect = {
      x: placements[0]!.labelX,
      y: placements[0]!.labelY,
      w: placements[0]!.tagW,
      h: placements[0]!.tagH,
    }
    const gap = 3
    const separated =
      rect.x + rect.w + gap <= obstacle.x ||
      obstacle.x + obstacle.w + gap <= rect.x ||
      rect.y + rect.h + gap <= obstacle.y ||
      obstacle.y + obstacle.h + gap <= rect.y
    expect(separated).toBe(true)
  })

  it('shifts district labels away from the player marker', () => {
    const players = layoutPlayerLabels([{ id: 'you', anchorX: 100, baselineY: 80 }])
    const districts = layoutDistrictLabels(
      [{ id: 'center', label: 'Центр', anchorX: 100, anchorY: 74 }],
      {
        obstacles: players.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h })),
      },
    )
    const district = districts[0]!
    const player = players[0]!
    const gap = 3
    const separated =
      district.x + district.w + gap <= player.x ||
      player.x + player.w + gap <= district.x ||
      district.y + district.h + gap <= player.y ||
      player.y + player.h + gap <= district.y
    expect(separated).toBe(true)
    expect(district.offsetX !== 0 || district.offsetY !== 0).toBe(true)
  })

  it('separates adjacent player markers', () => {
    const players = layoutPlayerLabels([
      { id: 'a', anchorX: 100, baselineY: 80 },
      { id: 'b', anchorX: 104, baselineY: 82 },
    ])
    const [a, b] = players
    const gap = 3
    const separated =
      a!.x + a!.w + gap <= b!.x ||
      b!.x + b!.w + gap <= a!.x ||
      a!.y + a!.h + gap <= b!.y ||
      b!.y + b!.h + gap <= a!.y
    expect(separated).toBe(true)
  })

  it('sizes district label boxes by text length', () => {
    expect(districtLabelWidth('Спальный пояс')).toBeGreaterThan(districtLabelWidth('Центр'))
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

  it('builds the full prism silhouette for building hit testing', () => {
    const layout = isoLayout()
    const { cx, cy } = isoCenterXY(3, 2, layout)
    const building = isoBlockStyle('residential_high').building!
    const vertices = isoBuildingHitPoints(cx, cy, layout, building)
      .split(' ')
      .map((pair) => pair.split(',').map(Number))
    // Roof top, two roof sides, two wall bottoms and the back wall corner.
    expect(vertices).toHaveLength(6)
    const { cy: by } = isoBuildingPlatformCenter(cx, cy, layout, building.inset)
    const roofTopY = by - building.bh
    expect(vertices[0]).toEqual([cx, roofTopY])
    const maxY = Math.max(...vertices.map(([, y]) => y!))
    // The silhouette reaches the base of the walls, below the roof.
    expect(maxY).toBeGreaterThan(by)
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
