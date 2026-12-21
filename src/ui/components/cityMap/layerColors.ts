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

function demandColor(factor: number): string {
  const t = Math.max(0, Math.min(1, (factor - 0.2) / 1.15))
  const r = Math.round(220 - t * 120)
  const g = Math.round(80 + t * 140)
  const b = Math.round(90 + t * 20)
  return `rgba(${r}, ${g}, ${b}, 0.42)`
}

function competitionColor(factor: number): string {
  const pressure = 1 - factor
  const t = Math.max(0, Math.min(1, pressure / 0.8))
  const r = Math.round(80 + t * 170)
  const g = Math.round(170 - t * 110)
  const b = Math.round(200 - t * 140)
  return `rgba(${r}, ${g}, ${b}, 0.4)`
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
