import { describe, expect, it } from 'vitest'
import { isoBuildingPlatformCenter, isoLayout } from '../cityMapIsoLayout'
import {
  STALL_AWNING_INSET,
  STALL_BOOTH_INSET,
  buildStallKioskMesh,
  isoStallMarkerLift,
  stallKioskPlatformY,
} from './isoStallKiosk'

describe('isoStallKiosk', () => {
  const layout = isoLayout()
  const cx = 120
  const cy = 80

  it('anchors elevated kiosk footprint on the building platform', () => {
    const platform = isoBuildingPlatformCenter(cx, cy, layout, STALL_BOOTH_INSET)
    const mesh = buildStallKioskMesh(cx, cy, layout, true)
    expect(stallKioskPlatformY(cx, cy, layout, true)).toBeCloseTo(cy + layout.d, 5)
    expect(mesh.boothLeft).toBeDefined()
    expect(mesh.boothTop).toContain(`${platform.cx},`)
  })

  it('keeps the awning overhang modest so the booth stays readable', () => {
    expect(STALL_AWNING_INSET - STALL_BOOTH_INSET).toBeLessThanOrEqual(0.12)
  })

  it('uses flat awning-only mesh when height is off', () => {
    const mesh = buildStallKioskMesh(cx, cy, layout, false)
    expect(mesh.boothLeft).toBeUndefined()
    expect(mesh.awningTop).toBeDefined()
    expect(mesh.counterPlate).toBeDefined()
  })

  it('uses lower label lift when flat', () => {
    expect(isoStallMarkerLift(layout, false)).toBeLessThan(isoStallMarkerLift(layout, true))
  })
})
