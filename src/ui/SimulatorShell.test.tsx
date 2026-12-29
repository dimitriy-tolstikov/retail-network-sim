import { act, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '@/storage'
import { setQuantity } from '@/test/form'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { SimulatorShell } from './SimulatorShell'

const analyticsChunk = vi.hoisted(() => ({ loaded: false }))

vi.mock('@/ui/screens/AnalyticsScreen', () => {
  analyticsChunk.loaded = true
  return { AnalyticsScreen: () => <div>ленивая аналитика</div> }
})

const cheapMilkState = () =>
  createTestSimulation({
    catalog: [{ id: 'prod-milk', name: 'Молоко', costCents: 80, priceCents: 120 }],
    companyCashCents: 10_000,
    stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
  })

describe('SimulatorShell', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('shows overview KPIs and switches screens via top nav', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    expect(screen.getByRole('heading', { name: 'Симулятор розничной сети' })).toBeInTheDocument()
    expect(screen.getAllByLabelText('Деньги компании')).toHaveLength(1)
    expect(screen.getByLabelText('Деньги компании')).toHaveTextContent('100,00 ₽')
    expect(screen.getByLabelText('Средства владельца')).toHaveTextContent('0,00 ₽')
    expect(screen.getAllByText('Ларёк').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('День симуляции')).toHaveTextContent('1')
    expect(screen.queryByLabelText('День недели')).not.toBeInTheDocument()

    expect(screen.getByRole('tab', { name: 'Главная' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel', { name: 'Главная' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Схема' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Настройки' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Адаптация' })).not.toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Следующий день' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ещё' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Симулировать дни' })).not.toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Вывести средства' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    expect(screen.getByRole('tabpanel', { name: 'Операции' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Следующий день' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Заказать товар' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Продать' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Вывести средства' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Развитие' }))
    expect(screen.getByRole('region', { name: 'Магазин' })).toBeInTheDocument()
  })

  it('loads the analytics screen only when it is opened', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    expect(analyticsChunk.loaded).toBe(false)

    // Keep the lazy import's resolution inside act: otherwise React may flush
    // the suspended update after the click's act scope and warn about it.
    await act(async () => {
      await user.click(screen.getByRole('tab', { name: 'Аналитика' }))
    })

    expect(await screen.findByText('ленивая аналитика')).toBeInTheDocument()
    expect(analyticsChunk.loaded).toBe(true)
  })

  it('opens adaptation in a drawer from the top bar', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    await user.click(screen.getByRole('button', { name: /Адаптация/i }))
    expect(screen.getByRole('button', { name: 'Сбросить адаптацию' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Адаптация' })).toBeInTheDocument()
  })

  it('opens settings in a centered modal from the gear button', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    expect(screen.queryByRole('button', { name: 'Экспорт JSON' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Настройки' }))
    expect(screen.getByRole('dialog', { name: 'Настройки' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Экспорт JSON' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Импорт JSON' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Сбросить состояние' })).toBeInTheDocument()
  })

  it('shows scheme and city map on the main screen without a separate map tab', () => {
    renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    expect(screen.getByLabelText('Схема сети')).toBeInTheDocument()
    expect(screen.getByText(/1 касса \+ 1 склад/)).toBeInTheDocument()
    expect(screen.getByLabelText('Карта города')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Точки' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Карта города' })).not.toBeInTheDocument()
  })

  it('advances the simulation day from the header on any screen', async () => {
    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          catalog: [{ id: 'prod-milk', name: 'Молоко', costCents: 80, priceCents: 120 }],
          companyCashCents: 10_000_000,
          stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    expect(screen.getByLabelText('День симуляции')).toHaveTextContent('1')

    await user.click(screen.getByRole('button', { name: 'Следующий день' }))

    expect(screen.getByLabelText('День симуляции')).toHaveTextContent('2')
  })

  it('places an order from the operations screen', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    await setQuantity(user, 10)
    await user.click(screen.getByRole('button', { name: 'Заказать товар' }))

    expect(screen.getByLabelText('Деньги компании')).toHaveTextContent('92,00 ₽')

    const pendingTable = screen.getByRole('table', { name: 'Ожидающие заказы' })
    expect(within(pendingTable).getByText('Молоко')).toBeInTheDocument()
    expect(within(pendingTable).getByDisplayValue('10')).toBeInTheDocument()

    const operationsTable = screen.getByRole('table', { name: 'Операции' })
    expect(within(operationsTable).getByText('Заказ')).toBeInTheDocument()
  })

  it('withdraw moves money from store cash to owner cash', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    const amountInput = screen.getByLabelText('Сумма вывода')
    await user.click(amountInput)
    await user.keyboard('{Control>}a{/Control}{Backspace}')
    await user.type(amountInput, '20')

    await user.click(screen.getByRole('button', { name: 'Вывести средства' }))

    expect(screen.getByLabelText('Деньги компании')).toHaveTextContent('80,00 ₽')
    expect(screen.getByLabelText('Средства владельца')).toHaveTextContent('20,00 ₽')

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    expect(
      within(screen.getByRole('table', { name: 'Операции' })).getByText('Вывод'),
    ).toBeInTheDocument()
  })

  it('shows a closable warning when the last simulation run stopped early', async () => {
    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          lastRunNotice: {
            day: 3,
            code: 'INSUFFICIENT_CASH',
            message: 'Недостаточно средств компании для оплаты аренды точки «Ларёк №1»',
          },
        })}
      />,
    )

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(/остановлена на дне 3/i)
    expect(alert).toHaveTextContent('Недостаточно средств компании для оплаты аренды')

    await user.click(within(alert).getByRole('button'))

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('persists state to localStorage after a successful operation', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    await setQuantity(user, 5)
    await user.click(screen.getByRole('button', { name: 'Заказать товар' }))

    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy()
    expect(localStorage.getItem(STORAGE_KEY)).toContain('prod-milk')
  })
})
