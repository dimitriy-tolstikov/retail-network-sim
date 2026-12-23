import type { CityLayoutVariant } from '../types'

export interface TerrainSample {
  isVoid: boolean
  r2: number
  parkOuter: number
}

/** Island shape for a variant: void outside the shoreline, park ring inside. */
export function sampleTerrain(
  x: number,
  y: number,
  width: number,
  height: number,
  variant: CityLayoutVariant,
  generationSeed: number,
): TerrainSample {
  const cx = width / 2 - 0.5
  const cy = height / 2 - 0.5
  let dx = (x - cx) / (width * 0.4)
  let dy = (y - cy) / (height * 0.36)
  const shoreline =
    0.12 * Math.sin(x * 0.88 + generationSeed * 0.01 + 1.1) * Math.cos(y * 0.74 - 0.35) +
    0.07 * Math.sin((x - y) * 0.42 + generationSeed * 0.002)

  let r2 = dx * dx + dy * dy + shoreline
  let voidThreshold = 1.06
  let parkOuter = 0.9

  if (variant === 'harbor') {
    dx += (x - width * 0.72) / (width * 0.55)
    r2 = dx * dx + dy * dy + shoreline * 0.85
    voidThreshold = 1.02
    parkOuter = 0.88
  } else if (variant === 'ring') {
    const ring = Math.abs(Math.sqrt(dx * dx + dy * dy) - 0.52)
    r2 = ring * ring * 1.35 + shoreline * 0.35
    voidThreshold = 1.12
  } else if (variant === 'plateau') {
    voidThreshold = 1.18
  }

  return { isVoid: r2 > voidThreshold, r2, parkOuter }
}
