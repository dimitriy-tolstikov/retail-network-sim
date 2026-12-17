import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { SimulatorShell } from '@/ui/SimulatorShell'

describe('AutomationScreen', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('labels threshold and order quantity on the automation tab', async () => {
    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          catalog: [{ id: 'prod-milk', name: 'Молоко', costCents: 80, priceCents: 120 }],
          stores: [
            {
              id: 'store-1',
              name: 'Ларёк №1',
              cashCents: 10_000,
              stock: [{ productId: 'prod-milk', quantity: 3 }],
            },
          ],
          automationRules: [
            {
              id: 'rule-auto-order-1',
              productId: 'prod-milk',
              minStock: 5,
              orderQty: 10,
              enabled: false,
            },
          ],
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Автоматика' }))

    expect(screen.getByLabelText('Товар для автозаказа')).toBeInTheDocument()
    expect(screen.getByLabelText('Порог остатка, шт.')).toBeInTheDocument()
    expect(screen.getByLabelText('Размер заказа, шт.')).toBeInTheDocument()
    expect(screen.getByText(/Сейчас на складах «Молоко»/)).toBeInTheDocument()
    expect(screen.getByText(/ниже порога/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Проверить сейчас' })).toBeInTheDocument()
  })
})
