import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createScreenProps, createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { AnalyticsScreen } from './AnalyticsScreen'

describe('AnalyticsScreen', () => {
  it('exposes the chart data as accessible tables', async () => {
    const state = createTestSimulation({
      dailyRevenueHistory: [{ day: 1, revenueCents: 12_345, unitsSold: 7 }],
      salesRolling: { 'prod-milk': [10, 20] },
    })
    const { user } = renderUi(<AnalyticsScreen {...createScreenProps({ state })} />)

    const summaries = screen.getAllByText('Таблица данных')
    expect(summaries).toHaveLength(2)
    for (const summary of summaries) {
      await user.click(summary)
    }

    const revenueTable = screen.getByRole('table', { name: 'Выручка по дням' })
    expect(revenueTable).toHaveTextContent('123')
    expect(revenueTable).toHaveTextContent('7')

    const productTable = screen.getByRole('table', { name: 'Продажи по товарам' })
    expect(productTable).toHaveTextContent('Молоко')
    expect(productTable).toHaveTextContent('15')
  })
})
