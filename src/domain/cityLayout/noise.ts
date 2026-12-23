/** Deterministic per-cell hash noise; the same seed always builds the same city. */
export function cellNoise(generationSeed: number, x: number, y: number): number {
  let h = (generationSeed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}
