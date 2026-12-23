import { describe, expect, it } from 'vitest'
import {
  clientPointToViewBoxFraction,
  normalizeWheelDelta,
  panViewBoxByScreenDelta,
  viewBoxScreenScale,
  zoomFactorFromWheelDelta,
} from './cityMapView'
import type { ViewBox } from '../cityMapIsoLayout'

const init: ViewBox = { x: 0, y: 0, w: 400, h: 300 }

describe('cityMapView', () => {
  it('uses the uniform meet scale instead of per-axis stretching', () => {
    // Wide host: the viewBox is letterboxed horizontally, scale stays 1.
    expect(viewBoxScreenScale({ left: 0, top: 0, width: 800, height: 300 }, init)).toBeCloseTo(1)
    // Tall host: the viewBox fits by height? width 800/400=2, height 600/300=2 → 2.
    expect(viewBoxScreenScale({ left: 0, top: 0, width: 800, height: 600 }, init)).toBeCloseTo(2)
    expect(viewBoxScreenScale({ left: 0, top: 0, width: 0, height: 300 }, init)).toBe(0)
  })

  it('maps client points into the letterboxed viewBox content', () => {
    const rect = { left: 100, top: 50, width: 800, height: 300 }
    // Content spans x 300..700 (400 user units at scale 1); its middle is 500.
    const center = clientPointToViewBoxFraction(rect, init, 500, 200)
    expect(center.mx).toBeCloseTo(0.5)
    expect(center.my).toBeCloseTo(0.5)
    // The left content edge, not the host edge, is mx=0.
    expect(clientPointToViewBoxFraction(rect, init, 300, 200).mx).toBeCloseTo(0)
    // Degenerate host falls back to the center.
    expect(
      clientPointToViewBoxFraction({ left: 0, top: 0, width: 0, height: 0 }, init, 10, 10),
    ).toEqual({ mx: 0.5, my: 0.5 })
  })

  it('pans 1:1 with the cursor at high zoom', () => {
    const zoomed = { x: 100, y: 80, w: 140, h: 105 }
    const moved = panViewBoxByScreenDelta(zoomed, init, 20, -10, 2)
    expect(moved.x).toBeCloseTo(90)
    expect(moved.y).toBeCloseTo(85)
  })

  it('still moves away from the frame edge instead of sticking', () => {
    const atRight = { x: 260, y: 195, w: 140, h: 105 }
    const back = panViewBoxByScreenDelta(atRight, init, 14, 10.5, 1)
    expect(back.x).toBeCloseTo(246)
    expect(back.y).toBeCloseTo(184.5)
  })

  it('scales wheel delta smoothly and symmetrically', () => {
    expect(zoomFactorFromWheelDelta(0)).toBe(1)
    expect(zoomFactorFromWheelDelta(100)).toBeGreaterThan(1)
    expect(zoomFactorFromWheelDelta(-100)).toBeLessThan(1)
    expect(zoomFactorFromWheelDelta(100) * zoomFactorFromWheelDelta(-100)).toBeCloseTo(1)
    // One big notch matches two small ones (exponential, not linear).
    expect(zoomFactorFromWheelDelta(100)).toBeCloseTo(zoomFactorFromWheelDelta(50) ** 2, 5)
    expect(zoomFactorFromWheelDelta(10_000)).toBeLessThanOrEqual(1.25)
    expect(zoomFactorFromWheelDelta(-10_000)).toBeGreaterThanOrEqual(0.8)
  })

  it('normalizes line and page wheel deltas to pixels', () => {
    expect(normalizeWheelDelta(3, 0)).toBe(3)
    expect(normalizeWheelDelta(3, 1)).toBe(48)
    expect(normalizeWheelDelta(1, 2)).toBe(100)
  })
})
