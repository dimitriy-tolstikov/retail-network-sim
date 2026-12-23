import { formatMoney } from '@/domain/money'

export function formatPlacementCostHint(costCents: number): string {
  return `Стоимость размещения: ${formatMoney(costCents)}`
}
