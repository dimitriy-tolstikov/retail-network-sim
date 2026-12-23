import type { CityLayoutVariant } from '../types'
import { CITY_LAYOUT_VARIANTS, VARIANT_LABELS } from './constants'

export function cityLayoutVariantLabel(variant: CityLayoutVariant): string {
  return VARIANT_LABELS[variant]
}

export function pickCityLayoutVariantFromSeed(seed: number): CityLayoutVariant {
  const index = Math.abs(seed) % CITY_LAYOUT_VARIANTS.length
  return CITY_LAYOUT_VARIANTS[index]!
}
