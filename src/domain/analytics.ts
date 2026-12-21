import { formatMoney } from './money'
import type { DailyRevenueSnapshot, ProductId, SimulationState } from './types'

export interface RevenueChartPoint {
  day: number
  revenueRub: number
  unitsSold: number
}

export interface ProductSalesChartPoint {
  productId: ProductId
  productName: string
  averageDailyUnits: number
}

export function buildRevenueChartSeries(state: SimulationState): RevenueChartPoint[] {
  const history = state.dailyRevenueHistory ?? []
  return history.map((entry) => ({
    day: entry.day,
    revenueRub: Math.round(entry.revenueCents / 100),
    unitsSold: entry.unitsSold,
  }))
}

export function buildProductSalesChartSeries(
  state: SimulationState,
  limit = 8,
): ProductSalesChartPoint[] {
  const rows = state.catalog.map((product) => {
    const rolls = state.salesRolling[product.id] ?? []
    const sum = rolls.reduce((acc, qty) => acc + qty, 0)
    const avg = rolls.length > 0 ? sum / rolls.length : 0
    return {
      productId: product.id,
      productName: product.name,
      averageDailyUnits: Math.round(avg * 10) / 10,
    }
  })

  return rows
    .filter((row) => row.averageDailyUnits > 0)
    .sort((a, b) => b.averageDailyUnits - a.averageDailyUnits)
    .slice(0, limit)
}

export function summarizeRevenueHistory(history: DailyRevenueSnapshot[]): {
  totalRevenueCents: number
  averageDailyRevenueCents: number
} {
  if (history.length === 0) {
    return { totalRevenueCents: 0, averageDailyRevenueCents: 0 }
  }
  const totalRevenueCents = history.reduce((sum, row) => sum + row.revenueCents, 0)
  return {
    totalRevenueCents,
    averageDailyRevenueCents: Math.round(totalRevenueCents / history.length),
  }
}

export function formatRevenueSummary(state: SimulationState): string {
  const { averageDailyRevenueCents } = summarizeRevenueHistory(state.dailyRevenueHistory ?? [])
  if (averageDailyRevenueCents <= 0) {
    return 'нет данных'
  }
  return `${formatMoney(averageDailyRevenueCents)} / день`
}
