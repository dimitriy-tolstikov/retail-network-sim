import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_KEY } from '@/storage'
import { setQuantity } from '@/test/form'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { SimulatorShell } from './SimulatorShell'

const cheapMilkState = () =>
  createTestSimulation({
    catalog: [{ id: 'prod-milk', name: 'Молоко', costCents: 80, priceCents: 120 }],
    stores: [{ id: 'store-1', name: 'Ларёк №1', cashCents: 10_000, stock: [] }],
  })

describe('SimulatorShell', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('shows overview KPIs and switches screens via top nav', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    expect(screen.getByRole('heading', { name: 'Retail Network Sim' })).toBeInTheDocument()
    expect(screen.getByLabelText('Касса магазина')).toHaveTextContent('100,00 ₽')
    expect(screen.getByLabelText('Средства владельца')).toHaveTextContent('0,00 ₽')
    expect(screen.getAllByText('Ларёк').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('День симуляции')).toHaveTextContent('1')
    expect(screen.getByLabelText('День недели')).toHaveTextContent(/понедельник/i)

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    expect(screen.getByRole('button', { name: 'Заказать товар' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Продать' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Вывести средства' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Адаптация' }))
    expect(screen.getByRole('button', { name: 'Сбросить адаптацию' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Этапы' }))
    expect(screen.getByRole('region', { name: 'Магазин' })).toBeInTheDocument()
  })

  it('places an order from the operations screen', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    await setQuantity(user, 10)
    await user.click(screen.getByRole('button', { name: 'Заказать товар' }))

    expect(screen.getByLabelText('Касса магазина')).toHaveTextContent('92,00 ₽')

    const pendingTable = screen.getByRole('table', { name: 'Ожидающие заказы' })
    expect(within(pendingTable).getByText('Молоко')).toBeInTheDocument()
    expect(within(pendingTable).getByDisplayValue('10')).toBeInTheDocument()

    const operationsTable = screen.getByRole('table', { name: 'Операции' })
    expect(within(operationsTable).getByText('Заказ')).toBeInTheDocument()
  })

  it('withdraw moves money from store cash to owner cash', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    await user.click(screen.getByRole('tab', { name: 'Операции' }))

    const amountInput = screen.getByLabelText('Сумма вывода')
    await user.click(amountInput)
    await user.keyboard('{Control>}a{/Control}{Backspace}')
    await user.type(amountInput, '20')

    await user.click(screen.getByRole('button', { name: 'Вывести средства' }))

    expect(screen.getByLabelText('Касса магазина')).toHaveTextContent('80,00 ₽')
    expect(screen.getByLabelText('Средства владельца')).toHaveTextContent('20,00 ₽')
    expect(
      within(screen.getByRole('table', { name: 'Операции' })).getByText('Вывод'),
    ).toBeInTheDocument()
  })

  it('persists state to localStorage after a successful operation', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    await setQuantity(user, 5)
    await user.click(screen.getByRole('button', { name: 'Заказать товар' }))

    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy()
    expect(localStorage.getItem(STORAGE_KEY)).toContain('prod-milk')
  })

  it('shows scheme screen content for the stall stage', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    await user.click(screen.getByRole('tab', { name: 'Схема' }))
    expect(screen.getByLabelText('Схема сети')).toBeInTheDocument()
    expect(screen.getByText(/1 касса \+ 1 склад/)).toBeInTheDocument()
  })
})
