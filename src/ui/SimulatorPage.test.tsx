import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { setQuantity } from '@/test/form'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { SimulatorPage } from './SimulatorPage'

describe('SimulatorPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('shows stage, store cash and day on the overview screen', () => {
    renderUi(
      <SimulatorPage
        initialState={createTestSimulation({
          companyCashCents: 10_000,
          stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
        })}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Симулятор розничной сети' })).toBeInTheDocument()
    expect(screen.getByText('Этап')).toBeInTheDocument()
    expect(screen.getAllByText('Ларёк').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('Деньги компании')).toHaveTextContent('100,00 ₽')
    expect(screen.getByLabelText('Средства владельца')).toHaveTextContent('0,00 ₽')
  })

  it('places an order: cash leaves now, stock stays empty until delivery day', async () => {
    const { user } = renderUi(
      <SimulatorPage
        initialState={createTestSimulation({
          catalog: [{ id: 'prod-milk', name: 'Молоко', costCents: 80, priceCents: 120 }],
          companyCashCents: 10_000,
          stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    await setQuantity(user, 10)
    await user.click(screen.getByRole('button', { name: 'Заказать товар' }))

    expect(screen.getByLabelText('Деньги компании')).toHaveTextContent('92,00 ₽')

    const stockTable = screen.getByRole('table', { name: 'Остатки' })
    expect(within(stockTable).getByText('Молоко')).toBeInTheDocument()
    expect(within(stockTable).queryByText('10')).not.toBeInTheDocument()

    const pendingTable = screen.getByRole('table', { name: 'Ожидающие заказы' })
    expect(within(pendingTable).getByText('Молоко')).toBeInTheDocument()
    expect(within(pendingTable).getByDisplayValue('10')).toBeInTheDocument()

    const operationsTable = screen.getByRole('table', { name: 'Операции' })
    expect(within(operationsTable).getByText('Заказ')).toBeInTheDocument()
  })
})
