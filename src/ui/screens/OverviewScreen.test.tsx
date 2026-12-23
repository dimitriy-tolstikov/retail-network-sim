import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LOW_STOCK_THRESHOLD } from '@/ui/constants'
import { createScreenProps, createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { OverviewScreen } from './OverviewScreen'

describe('OverviewScreen', () => {
  it('alerts about low stock but not about empty or healthy positions', () => {
    renderUi(
      <OverviewScreen
        {...createScreenProps({
          state: createTestSimulation({
            catalog: [
              { id: 'prod-milk', name: 'Молоко', costCents: 100, priceCents: 200 },
              { id: 'prod-bread', name: 'Хлеб', costCents: 100, priceCents: 200 },
              { id: 'prod-salt', name: 'Соль', costCents: 100, priceCents: 200 },
            ],
            stores: [
              {
                id: 'store-1',
                name: 'Ларёк №1',
                stockLots: [
                  { productId: 'prod-milk', quantity: 5 },
                  { productId: 'prod-bread', quantity: 0 },
                  { productId: 'prod-salt', quantity: LOW_STOCK_THRESHOLD },
                ],
              },
            ],
          }),
        })}
      />,
    )

    const alert = screen.getByText('Низкие остатки').closest('.ant-alert') as HTMLElement
    expect(alert).not.toBeNull()
    expect(alert).toHaveTextContent('Ларёк №1: «Молоко» — 5 шт.')
    expect(alert).not.toHaveTextContent('Хлеб')
    expect(alert).not.toHaveTextContent('Соль')
  })

  it('does not show the low stock alert when every position is empty or healthy', () => {
    renderUi(
      <OverviewScreen
        {...createScreenProps({
          state: createTestSimulation({
            stores: [
              {
                id: 'store-1',
                name: 'Ларёк №1',
                stockLots: [{ productId: 'prod-milk', quantity: LOW_STOCK_THRESHOLD }],
              },
            ],
          }),
        })}
      />,
    )

    expect(screen.queryByText('Низкие остатки')).not.toBeInTheDocument()
  })

  it('shows the city map, the active store panel and the network scheme', () => {
    renderUi(
      <OverviewScreen
        {...createScreenProps({
          state: createTestSimulation({
            stores: [
              { id: 'store-1', name: 'Ларёк №1', stockLots: [] },
              { id: 'store-2', name: 'Магазин №2', stockLots: [] },
            ],
          }),
          activeStoreId: 'store-2',
        })}
      />,
    )

    expect(screen.getByText('Карта города')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /изометрическая карта/i })).toBeInTheDocument()
    expect(screen.getByText('Точка: Магазин №2')).toBeInTheDocument()
    expect(screen.getByText('Топология сети')).toBeInTheDocument()
    expect(screen.getByLabelText('Схема сети')).toBeInTheDocument()
    expect(screen.getByText('Вывод средств владельцу')).toBeInTheDocument()
  })
})
