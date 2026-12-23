import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import type {
  Operation,
  OrderOperation,
  SaleOperation,
  SupplyOperation,
  WithdrawOperation,
  WriteOffOperation,
} from '@/domain'
import { setQuantity } from '@/test/form'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { formatOperationDateTime } from '@/ui/formatDateTime'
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

const milkId = 'prod-milk'

function supplyOperation(
  id: string,
  storeId: string,
  createdAt: string,
  quantity: number,
): SupplyOperation {
  return {
    id,
    type: 'supply',
    storeId,
    createdAt,
    productId: milkId,
    quantity,
    unitCostCents: 8_000,
    totalCostCents: 8_000 * quantity,
  }
}

function orderOperation(
  id: string,
  storeId: string,
  createdAt: string,
  quantity: number,
): OrderOperation {
  return {
    id,
    type: 'order',
    storeId,
    createdAt,
    productId: milkId,
    quantity,
    unitCostCents: 8_000,
    totalCostCents: 8_000 * quantity,
    pendingOrderId: 'pending-1',
  }
}

function saleOperation(
  id: string,
  storeId: string,
  createdAt: string,
  quantity: number,
): SaleOperation {
  return {
    id,
    type: 'sale',
    storeId,
    createdAt,
    productId: milkId,
    quantity,
    unitPriceCents: 12_000,
    totalRevenueCents: 12_000 * quantity,
  }
}

function writeOffOperation(
  id: string,
  storeId: string,
  createdAt: string,
  quantity: number,
): WriteOffOperation {
  return {
    id,
    type: 'writeoff',
    storeId,
    createdAt,
    productId: milkId,
    quantity,
    description: `Списание ${quantity} шт.`,
  }
}

async function pickSelectOption(
  user: UserEvent,
  selectName: string,
  optionTitle: string,
): Promise<void> {
  await user.click(screen.getByRole('combobox', { name: selectName }))
  const dropdown = await waitFor(() => {
    const nodes = document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden)')
    expect(nodes.length).toBeGreaterThan(0)
    return nodes[nodes.length - 1] as HTMLElement
  })
  await user.click(within(dropdown).getByTitle(optionTitle))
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

describe('OperationsScreen history details', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('shows operation timestamps and stock delta with before/after values', async () => {
    const operations: Operation[] = [
      supplyOperation('op-supply', 'store-1', '2024-01-01T10:00:00.000Z', 20),
      saleOperation('op-sale', 'store-1', '2024-01-02T10:00:00.000Z', 4),
      writeOffOperation('op-writeoff', 'store-1', '2024-01-03T10:00:00.000Z', 6),
      orderOperation('op-order', 'store-1', '2024-01-04T10:00:00.000Z', 7),
    ]

    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          catalog: [{ id: milkId, name: 'Молоко', costCents: 8_000, priceCents: 12_000 }],
          stores: [
            { id: 'store-1', name: 'Ларёк №1', stockLots: [{ productId: milkId, quantity: 10 }] },
          ],
          operations,
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    const table = screen.getByRole('table', { name: 'Операции' })

    const supplyRow = within(table).getByText('+20').closest('tr')
    expect(supplyRow).not.toBeNull()
    expect(
      within(supplyRow as HTMLElement).getByText(
        formatOperationDateTime('2024-01-01T10:00:00.000Z'),
      ),
    ).toBeInTheDocument()
    expect(within(supplyRow as HTMLElement).getByText('0 → 20')).toBeInTheDocument()

    const saleRow = within(table).getByText('−4').closest('tr')
    expect(saleRow).not.toBeNull()
    expect(within(saleRow as HTMLElement).getByText('20 → 16')).toBeInTheDocument()

    const writeOffRow = within(table).getByText('−6').closest('tr')
    expect(writeOffRow).not.toBeNull()
    expect(within(writeOffRow as HTMLElement).getByText('16 → 10')).toBeInTheDocument()

    const orderRow = within(table)
      .getByText(formatOperationDateTime('2024-01-04T10:00:00.000Z'))
      .closest('tr')
    expect(orderRow).not.toBeNull()
    expect(within(orderRow as HTMLElement).getByText('0')).toBeInTheDocument()
    expect(within(orderRow as HTMLElement).getByText('ожидает поставки')).toBeInTheDocument()
  })

  it('combines type, store, period and text filters', async () => {
    const operations: Operation[] = [
      supplyOperation('op-1', 'store-1', '2024-01-10T12:00:00.000Z', 3),
      saleOperation('op-2', 'store-2', '2024-01-11T12:00:00.000Z', 2),
      supplyOperation('op-3', 'store-1', '2024-02-10T12:00:00.000Z', 4),
    ]

    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          catalog: [{ id: milkId, name: 'Молоко', costCents: 8_000, priceCents: 12_000 }],
          stores: [
            { id: 'store-1', name: 'Ларёк №1', stockLots: [{ productId: milkId, quantity: 10 }] },
            { id: 'store-2', name: 'Ларёк №2', stockLots: [{ productId: milkId, quantity: 5 }] },
          ],
          operations,
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    const getTable = () => screen.getByRole('table', { name: 'Операции' })
    expect(within(getTable()).getAllByRole('row')).toHaveLength(4) // header + 3

    await pickSelectOption(user, 'Тип операции', 'Продажа')
    expect(within(getTable()).getAllByRole('row')).toHaveLength(2) // header + sale

    await pickSelectOption(user, 'Магазин операции', 'Ларёк №1')
    expect(within(getTable()).getByText('Ничего не найдено')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Сбросить' }))
    expect(within(getTable()).getAllByRole('row')).toHaveLength(4)

    fireEvent.change(screen.getByLabelText('Период с'), { target: { value: '2024-02-01' } })
    fireEvent.change(screen.getByLabelText('Период по'), { target: { value: '2024-02-29' } })
    expect(within(getTable()).getAllByRole('row')).toHaveLength(2) // header + February supply

    fireEvent.change(screen.getByLabelText('Период с'), { target: { value: '2024-01-01' } })
    fireEvent.change(screen.getByLabelText('Период по'), { target: { value: '2024-01-31' } })
    expect(within(getTable()).getAllByRole('row')).toHaveLength(3) // header + 2 January ops

    const search = screen.getByLabelText('Фильтр операций')
    fireEvent.change(search, { target: { value: 'молоко' } })
    expect(within(getTable()).getAllByRole('row')).toHaveLength(3)
    fireEvent.change(search, { target: { value: 'молоко нет-такого' } })
    expect(within(getTable()).getByText('Ничего не найдено')).toBeInTheDocument()
  }, 90_000)

  it('filters stock by product search and low stock toggle', async () => {
    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          catalog: [
            { id: 'prod-milk', name: 'Молоко', costCents: 8_000, priceCents: 12_000 },
            { id: 'prod-bread', name: 'Хлеб', costCents: 5_000, priceCents: 9_000 },
            { id: 'prod-salt', name: 'Соль', costCents: 1_000, priceCents: 3_000 },
          ],
          stores: [
            {
              id: 'store-1',
              name: 'Ларёк №1',
              stockLots: [
                { productId: 'prod-milk', quantity: 10 },
                { productId: 'prod-bread', quantity: 20 },
                { productId: 'prod-salt', quantity: 0 },
              ],
            },
          ],
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    const getStockTable = () => screen.getByRole('table', { name: 'Остатки' })
    expect(within(getStockTable()).getAllByRole('row')).toHaveLength(4) // header + 3

    const search = screen.getByLabelText('Поиск по остаткам')
    fireEvent.change(search, { target: { value: 'мол' } })
    expect(within(getStockTable()).getAllByRole('row')).toHaveLength(2)
    expect(within(getStockTable()).getByText('Молоко')).toBeInTheDocument()
    expect(within(getStockTable()).queryByText('Хлеб')).not.toBeInTheDocument()

    fireEvent.change(search, { target: { value: '' } })
    await user.click(screen.getByRole('checkbox', { name: /Низкий остаток/ }))
    expect(within(getStockTable()).getAllByRole('row')).toHaveLength(3) // header + milk + salt
    expect(within(getStockTable()).queryByText('Хлеб')).not.toBeInTheDocument()
    expect(within(getStockTable()).getByText('Соль')).toBeInTheDocument()
  })

  it('shows shelf price with two decimal places', async () => {
    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          catalog: [{ id: milkId, name: 'Молоко', costCents: 8_000, priceCents: 10_020 }],
          stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    expect(screen.getByLabelText('Ценник Молоко')).toHaveValue('100,20')
  })

  it('labels debug_grant and falls back safely for unknown operation types', async () => {
    const debugGrant = {
      id: 'op-debug',
      type: 'debug_grant',
      storeId: 'store-1',
      createdAt: '2024-01-04T10:00:00.000Z',
      amountCents: 500,
      description: 'Отладочное начисление',
    } as unknown as Operation
    const mystery = {
      id: 'op-mystery',
      type: 'mystery',
      storeId: 'store-1',
      createdAt: '2024-01-05T10:00:00.000Z',
    } as unknown as Operation

    const { user } = renderUi(
      <SimulatorShell
        initialState={createTestSimulation({
          catalog: [{ id: milkId, name: 'Молоко', costCents: 8_000, priceCents: 12_000 }],
          stores: [{ id: 'store-1', name: 'Ларёк №1', stockLots: [] }],
          operations: [debugGrant, mystery],
        })}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Операции' }))
    const table = screen.getByRole('table', { name: 'Операции' })
    expect(within(table).getByText('Начисление (отладка)')).toBeInTheDocument()
    expect(within(table).getByText('+5,00 ₽')).toBeInTheDocument()
    expect(within(table).getByText('Операция (mystery)')).toBeInTheDocument()
  })
})
