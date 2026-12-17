import type { BusinessStage } from './types'

const STAGE_LABELS: Record<BusinessStage, string> = {
  stall: 'Ларёк',
  shop: 'Магазин',
  network: 'Сеть',
}

export function getStageLabel(stage: BusinessStage): string {
  return STAGE_LABELS[stage]
}
