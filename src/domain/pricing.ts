import { DomainError } from './types'

/** Shelf price for a given margin-on-price share: (price - cost) / price. */
export function priceCentsForTargetMargin(costCents: number, marginOnPriceRate: number): number {
  if (marginOnPriceRate >= 1) {
    throw new DomainError('INVALID_AMOUNT', 'Маржа должна быть меньше 100%')
  }
  const safeMargin = Math.max(0, marginOnPriceRate)
  if (safeMargin === 0) {
    return Math.max(1, costCents)
  }
  return Math.max(1, Math.round(costCents / (1 - safeMargin)))
}

export function marketPriceCentsFromCost(costCents: number, targetMarginRate: number): number {
  return Math.max(costCents, priceCentsForTargetMargin(costCents, targetMarginRate))
}
