import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import {
  buildProductSalesChartSeries,
  buildRevenueChartSeries,
  formatRevenueSummary,
  summarizeRevenueHistory,
} from './analytics'
import { formatMoney } from './money'
import type { DailyRevenueSnapshot } from './types'

function history(
  ...rows: [day: number, revenueCents: number, unitsSold: number][]
): DailyRevenueSnapshot[] {
  return rows.map(([day, revenueCents, unitsSold]) => ({ day, revenueCents, unitsSold }))
}

describe('buildRevenueChartSeries', () => {
  it('maps revenue history to chart points and converts cents to whole rubles', () => {
    const state = createTestSimulation({
      dailyRevenueHistory: history([1, 12_345, 7], [2, 5_050, 3]),
    })

    expect(buildRevenueChartSeries(state)).toEqual([
      { day: 1, revenueRub: 123, unitsSold: 7 },
      { day: 2, revenueRub: 51, unitsSold: 3 },
    ])
  })

  it('returns an empty series when there is no revenue history', () => {
    expect(buildRevenueChartSeries(createTestSimulation())).toEqual([])
  })
})

describe('buildProductSalesChartSeries', () => {
  it('averages rolling sales per product and drops products without sales', () => {
    const state = createTestSimulation({
      salesRolling: { 'prod-milk': [10, 20], 'prod-bread': [] },
    })

    expect(buildProductSalesChartSeries(state)).toEqual([
      { productId: 'prod-milk', productName: 'Молоко', averageDailyUnits: 15 },
    ])
  })

  it('rounds averages to one decimal', () => {
    const state = createTestSimulation({ salesRolling: { 'prod-milk': [1, 2] } })

    expect(buildProductSalesChartSeries(state)[0]?.averageDailyUnits).toBe(1.5)
  })

  it('averages over zero-sale days too', () => {
    const state = createTestSimulation({ salesRolling: { 'prod-milk': [10, 0] } })

    expect(buildProductSalesChartSeries(state)[0]?.averageDailyUnits).toBe(5)
  })

  it('sorts by average sales descending and honors the limit', () => {
    const state = createTestSimulation({
      catalog: [
        { id: 'prod-a', name: 'А', costCents: 100, priceCents: 200 },
        { id: 'prod-b', name: 'Б', costCents: 100, priceCents: 200 },
        { id: 'prod-c', name: 'В', costCents: 100, priceCents: 200 },
      ],
      salesRolling: { 'prod-a': [5], 'prod-b': [20], 'prod-c': [10] },
    })

    expect(buildProductSalesChartSeries(state, 2).map((row) => row.productId)).toEqual([
      'prod-b',
      'prod-c',
    ])
    expect(buildProductSalesChartSeries(state).map((row) => row.productId)).toEqual([
      'prod-b',
      'prod-c',
      'prod-a',
    ])
  })
})

describe('summarizeRevenueHistory', () => {
  it('returns zeros for an empty history', () => {
    expect(summarizeRevenueHistory([])).toEqual({
      totalRevenueCents: 0,
      averageDailyRevenueCents: 0,
    })
  })

  it('sums revenue and rounds the daily average across all days', () => {
    expect(summarizeRevenueHistory(history([1, 1_001, 1], [2, 2_000, 1], [3, 999, 1]))).toEqual({
      totalRevenueCents: 4_000,
      averageDailyRevenueCents: 1_333,
    })
  })
})

describe('formatRevenueSummary', () => {
  it('reports no data when history is empty', () => {
    expect(formatRevenueSummary(createTestSimulation())).toBe('нет данных')
  })

  it('reports no data when the average rounds down to zero', () => {
    const state = createTestSimulation({ dailyRevenueHistory: history([1, 0, 0]) })

    expect(formatRevenueSummary(state)).toBe('нет данных')
  })

  it('formats the average daily revenue as money', () => {
    const state = createTestSimulation({ dailyRevenueHistory: history([1, 12_345, 4]) })

    expect(formatRevenueSummary(state)).toBe(`${formatMoney(12_345)} / день`)
  })
})
