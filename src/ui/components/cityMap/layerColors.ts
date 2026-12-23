import type { CityCellKind } from '@/domain'
import type { CityMapLayerMode } from './types'

const DISTRICT_TINT: Partial<Record<CityCellKind, string>> = {
  residential_high: 'rgba(100, 116, 139, 0.28)',
  residential_mid: 'rgba(148, 163, 184, 0.22)',
  residential_low: 'rgba(203, 213, 225, 0.2)',
  commercial: 'rgba(253, 224, 71, 0.16)',
  park: 'rgba(34, 197, 94, 0.18)',
  street: 'rgba(51, 65, 85, 0.12)',
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/** Low demand is warm red, high demand is green; strong alpha for the heat map. */
function demandColor(factor: number): string {
  const t = clamp01((factor - 0.2) / 1.15)
  const r = Math.round(239 - t * 205)
  const g = Math.round(68 + t * 129)
  const b = Math.round(68 + t * 26)
  return `rgba(${r}, ${g}, ${b}, 0.72)`
}

/** Calm market is cool blue, crowded competition turns red; strong alpha. */
function competitionColor(factor: number): string {
  const t = clamp01((1 - factor) / 0.8)
  const r = Math.round(14 + t * 225)
  const g = Math.round(165 - t * 97)
  const b = Math.round(233 - t * 165)
  return `rgba(${r}, ${g}, ${b}, 0.7)`
}

export function layerOverlayFill(
  mode: CityMapLayerMode,
  kind: CityCellKind,
  demandFactor: number,
  competitionFactor: number,
): string {
  if (kind === 'void') {
    return 'transparent'
  }
  switch (mode) {
    case 'districts':
      return DISTRICT_TINT[kind] ?? 'rgba(255,255,255,0.05)'
    case 'demand':
      return demandColor(demandFactor)
    case 'competition':
      return competitionColor(competitionFactor)
    default:
      return 'transparent'
  }
}
