import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { WithdrawOperation } from '@/domain'
import { setQuantity } from '@/test/form'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { SimulatorShell } from '@/ui/SimulatorShell'

const cheapMilkState = () =>
  createTestSimulation({
    day: 1,
    catalog: [{ id: 'prod-milk', name: 'Молоко', costCents: 80, priceCents: 120 }],
    companyCashCents: 10_000,
    stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
  })

function createWithdrawOps(count: number): WithdrawOperation[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `op-${index + 1}`,
    type: 'withdraw',
    storeId: 'store-1',
    amountCents: 100,
    createdAt: `2024-01-${String((index % 28) + 1).padStart(2, '0')}T10:00:00.000Z`,
  }))
}

describe('OperationsScreen inputs', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('uses Ant Design select for the product picker', async () => {
    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          catalog: [
            { id: 'prod-milk', name: 'Молоко', costCents: 80, priceCents: 120 },
            { id: 'prod-bread', name: 'Хлеб', costCents: 50, priceCents: 90 },
          ],
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Операции' }))

    // Do not open the dropdown in jsdom: rc-trigger animations leave
    // pointer-events:none forever (ant-design#31105) and hang userEvent.
    expect(document.querySelector('select[aria-label="Товар"]')).toBeNull()
    const productSelect = screen.getByRole('combobox', { name: 'Товар' })
    expect(productSelect).toBeInTheDocument()
    expect(productSelect.closest('.ant-select')).toHaveTextContent('Молоко')
  })

  it('shows thousand separators in quantity and money inputs', async () => {
    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          catalog: [{ id: 'prod-milk', name: 'Молоко', costCents: 80, priceCents: 120 }],
          companyCashCents: 1_000_000,
          stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    await setQuantity(user, 10_000)
    expect(screen.getByLabelText('Количество')).toHaveValue('10 000')

    await user.click(screen.getByRole('tab', { name: 'Главная' }))
    const amountInput = screen.getByLabelText('Сумма вывода')
    await user.click(amountInput)
    await user.keyboard('{Control>}a{/Control}{Backspace}')
    await user.type(amountInput, '12500')
    expect(amountInput).toHaveValue('12 500')
  })

  it('changes operations history page size when the user picks another size', async () => {
    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          // >50 so Ant Design shows the size changer by default
          operations: createWithdrawOps(55),
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Операции' }))

    const operationsTable = screen.getByRole('table', { name: 'Операции' })
    expect(within(operationsTable).getAllByRole('row')).toHaveLength(11) // header + 10

    const pageSizeSelect = screen.getByRole('combobox', { name: 'размер страницы' })
    await user.click(pageSizeSelect)
    await user.click(await screen.findByTitle('20 / стр.'))

    expect(within(operationsTable).getAllByRole('row')).toHaveLength(21) // header + 20
  })
})

describe('OperationsScreen pending orders', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('merges a second order for the same product into one pending row', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    await setQuantity(user, 10)
    await user.click(screen.getByRole('button', { name: 'Заказать товар' }))
    await setQuantity(user, 5)
    await user.click(screen.getByRole('button', { name: 'Заказать товар' }))

    const pendingTable = screen.getByRole('table', { name: 'Ожидающие заказы' })
    expect(within(pendingTable).getAllByRole('row')).toHaveLength(2) // header + 1
    expect(within(pendingTable).getByDisplayValue('15')).toBeInTheDocument()
    expect(screen.getByLabelText('Деньги компании')).toHaveTextContent('88,00 ₽')
  })

  it('lets the user pick an arrival day when placing an order', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    await setQuantity(user, 10)

    const arriveInput = screen.getByLabelText('День прибытия')
    await user.click(arriveInput)
    await user.keyboard('{Control>}a{/Control}{Backspace}')
    await user.type(arriveInput, '5')
    await user.click(screen.getByRole('button', { name: 'Заказать товар' }))

    const pendingTable = screen.getByRole('table', { name: 'Ожидающие заказы' })
    expect(within(pendingTable).getByText('5')).toBeInTheDocument()
  })

  it('edits pending quantity and cancels before the next day', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    await setQuantity(user, 10)
    await user.click(screen.getByRole('button', { name: 'Заказать товар' }))

    for (let qty = 10; qty > 4; qty -= 1) {
      const pendingTable = screen.getByRole('table', { name: 'Ожидающие заказы' })
      await user.click(
        within(pendingTable).getByRole('button', { name: 'Уменьшить количество поставки' }),
      )
      await waitFor(() =>
        expect(
          within(screen.getByRole('table', { name: 'Ожидающие заказы' })).getByLabelText(
            'Количество поставки',
          ),
        ).toHaveValue(String(qty - 1)),
      )
    }

    expect(screen.getByLabelText('Деньги компании')).toHaveTextContent('96,80 ₽')
    const pendingAfterEdit = screen.getByRole('table', { name: 'Ожидающие заказы' })
    expect(within(pendingAfterEdit).getByDisplayValue('4')).toBeInTheDocument()

    await user.click(within(pendingAfterEdit).getByRole('button', { name: 'Отменить' }))
    expect(
      within(screen.getByRole('table', { name: 'Ожидающие заказы' })).getByText(
        'Нет ожидающих заказов',
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Деньги компании')).toHaveTextContent('100,00 ₽')
  }, 60_000)

  it('highlights pending quantity red when increase exceeds cash and does not apply it', async () => {
    const { user } = renderUi(<SimulatorShell initialState={cheapMilkState()} />)

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    await setQuantity(user, 124)
    await user.click(screen.getByRole('button', { name: 'Заказать товар' }))

    let pendingTable = screen.getByRole('table', { name: 'Ожидающие заказы' })
    expect(within(pendingTable).getByLabelText('Количество поставки')).toHaveValue('124')
    expect(screen.getByLabelText('Деньги компании')).toHaveTextContent('0,80 ₽')

    await user.click(
      within(pendingTable).getByRole('button', { name: 'Увеличить количество поставки' }),
    )
    await waitFor(() => {
      pendingTable = screen.getByRole('table', { name: 'Ожидающие заказы' })
      expect(within(pendingTable).getByLabelText('Количество поставки')).toHaveValue('125')
    })
    expect(screen.getByLabelText('Деньги компании')).toHaveTextContent('0,00 ₽')
    expect(
      within(pendingTable).getByRole('button', { name: 'Увеличить количество поставки' }),
    ).toBeDisabled()

    const pendingQty = within(pendingTable).getByLabelText('Количество поставки')
    await user.click(pendingQty)
    await user.keyboard('{Control>}a{/Control}{Backspace}')
    await user.type(pendingQty, '126')

    expect(pendingQty.closest('.ant-input-number')).toHaveClass('ant-input-number-status-error')
    expect(screen.getByLabelText('Деньги компании')).toHaveTextContent('0,00 ₽')

    await user.tab()
    await waitFor(() => {
      const restored = within(
        screen.getByRole('table', { name: 'Ожидающие заказы' }),
      ).getByLabelText('Количество поставки')
      expect(restored).toHaveValue('125')
      expect(restored.closest('.ant-input-number')).not.toHaveClass('ant-input-number-status-error')
    })
  })
})
