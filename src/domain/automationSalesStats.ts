import type { ProductId, SimulationState } from './types'
import type { ProductSales } from './demand'

export const SALES_ROLLING_MAX_DAYS = 30

export function recordDailySales(state: SimulationState, sales: ProductSales[]): SimulationState {
  const salesRolling = { ...state.salesRolling }

  for (const sale of sales) {
    if (sale.quantity < 0) continue
    const history = [...(salesRolling[sale.productId] ?? []), sale.quantity]
    if (history.length > SALES_ROLLING_MAX_DAYS) {
      history.splice(0, history.length - SALES_ROLLING_MAX_DAYS)
    }
    salesRolling[sale.productId] = history
  }

  return { ...state, salesRolling }
}

export function getAverageDailySales(
  state: SimulationState,
  productId: ProductId,
  windowDays: number,
): number {
  const history = state.salesRolling[productId] ?? []
  if (history.length === 0 || windowDays <= 0) return 0

  const slice = history.slice(-windowDays)
  if (slice.length === 0) return 0
  const sum = slice.reduce((acc, qty) => acc + qty, 0)
  return sum / slice.length
}
