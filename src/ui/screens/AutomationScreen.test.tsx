import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { formatOperationDateTime } from '@/ui/formatDateTime'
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
              stockLots: [{ productId: 'prod-milk', quantity: 3 }],
            },
          ],
          automationUnlocks: ['onec-core'],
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
    await user.click(screen.getByRole('tab', { name: 'Правила автоматики' }))

    expect(screen.getByLabelText('Список правил автозаказа')).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Молоко/ })).toBeInTheDocument()
    expect(screen.getByLabelText('Товар для автозаказа')).toBeInTheDocument()
    expect(screen.getByLabelText('Порог остатка, шт.')).toBeInTheDocument()
    expect(screen.getByLabelText('Размер заказа, шт.')).toBeInTheDocument()
    expect(screen.getByText(/Сейчас на складах «Молоко»/)).toBeInTheDocument()
    expect(screen.getByText(/ниже порога/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Проверить сейчас' })).toBeInTheDocument()
  })

  it('formats automation trigger timestamps instead of raw ISO', async () => {
    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          catalog: [{ id: 'prod-milk', name: 'Молоко', costCents: 80, priceCents: 120 }],
          stores: [
            {
              id: 'store-1',
              name: 'Ларёк №1',
              stockLots: [{ productId: 'prod-milk', quantity: 0 }],
            },
          ],
          automationUnlocks: ['onec-core'],
          automationRules: [
            {
              id: 'rule-1',
              productId: 'prod-milk',
              minStock: 5,
              orderQty: 10,
              enabled: true,
            },
          ],
          operations: [
            {
              id: 'op-auto-1',
              type: 'automation',
              storeId: 'store-1',
              createdAt: '2027-01-15T21:30:00.350Z',
              ruleId: 'rule-1',
              description: 'Автозаказ',
              relatedOperationId: 'op-order-1',
            },
          ],
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Автоматика' }))
    await user.click(screen.getByRole('tab', { name: 'Правила автоматики' }))

    const iso = '2027-01-15T21:30:00.350Z'
    const journal = screen.getByLabelText('Журнал срабатываний автоматизации')
    expect(journal).toHaveTextContent(formatOperationDateTime(iso))
    expect(journal).not.toHaveTextContent(iso)
  })

  it('shows purchase prompt when 1C automation module is not bought', async () => {
    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          automationUnlocks: [],
          automationRules: [],
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Автоматика' }))

    expect(screen.getByText('Купите 1С: Автоматизация')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Правила автоматики' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(screen.getByLabelText('Дерево улучшений автоматизации')).toBeInTheDocument()
  })
})
