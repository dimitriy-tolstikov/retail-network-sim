import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'
import type {
  Operation,
  OrderOperation,
  RegisterOperation,
  RentOperation,
  SaleOperation,
  StorageOperation,
  UpgradeOperation,
  WithdrawOperation,
} from '@/domain'
import { createScreenProps, createTestSimulation, milkProduct } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { TotalsScreen } from './TotalsScreen'

const sale: SaleOperation = {
  id: 'op-sale',
  type: 'sale',
  storeId: 'store-1',
  createdAt: '2026-01-10T10:00:00.000Z',
  productId: 'prod-milk',
  quantity: 2,
  unitPriceCents: 10_000,
  totalRevenueCents: 18_000,
  taxCents: 2_000,
}

const order: OrderOperation = {
  id: 'op-order',
  type: 'order',
  storeId: 'store-1',
  createdAt: '2026-01-11T10:00:00.000Z',
  productId: 'prod-milk',
  quantity: 5,
  unitCostCents: 1_000,
  totalCostCents: 5_000,
  dutyCents: 500,
  pendingOrderId: 'po-1',
}

const rent: RentOperation = {
  id: 'op-rent',
  type: 'rent',
  storeId: 'store-1',
  createdAt: '2026-01-12T10:00:00.000Z',
  amountCents: 1_000,
  description: 'Аренда за день',
}

const storage: StorageOperation = {
  id: 'op-storage',
  type: 'storage',
  storeId: 'store-1',
  createdAt: '2026-01-13T10:00:00.000Z',
  amountCents: 300,
  description: 'Хранение склада',
  overCapacity: false,
  stockUnits: 5,
  capacityUnits: 100,
}

const withdraw: WithdrawOperation = {
  id: 'op-withdraw',
  type: 'withdraw',
  storeId: 'store-1',
  createdAt: '2026-01-14T10:00:00.000Z',
  amountCents: 4_000,
}

const operations: Operation[] = [sale, order, rent, storage, withdraw]

const ledger = {
  company: { openingCents: 100_000, archivedEffectCents: 0 },
  owner: { openingCents: 0, archivedEffectCents: 0 },
}

function expectCard(title: string, value: string): void {
  const titleNode = screen
    .getAllByText(title)
    .find((node) => node.classList.contains('ant-statistic-title'))
  expect(titleNode).toBeDefined()
  const card = titleNode?.closest('.ant-card')
  expect(card).not.toBeNull()
  expect(within(card as HTMLElement).getByText(value)).toBeInTheDocument()
}

function cardByTitle(title: string): HTMLElement {
  const card = screen.getByText(title).closest('.ant-card')
  expect(card).not.toBeNull()
  return card as HTMLElement
}

async function pickSelectOption(user: UserEvent, optionTitle: string): Promise<void> {
  await user.click(screen.getByRole('combobox'))
  const dropdown = await waitFor(() => {
    const nodes = document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden)')
    expect(nodes.length).toBeGreaterThan(0)
    return nodes[nodes.length - 1] as HTMLElement
  })
  await user.click(within(dropdown).getByTitle(optionTitle))
}

describe('TotalsScreen', () => {
  it('shows revenue, tax, duty, rent, storage and withdrawals as separate cards', () => {
    renderUi(
      <TotalsScreen {...createScreenProps({ state: createTestSimulation({ operations }) })} />,
    )

    expect(screen.getByText(/Итоги за весь период/i)).toBeInTheDocument()
    expectCard('Выручка (после налога)', '180,00 ₽')
    expectCard('Выручка до налога', '200,00 ₽')
    expectCard('Налог', '20,00 ₽')
    expectCard('Затраты на заказы', '50,00 ₽')
    expectCard('Пошлина (в заказах)', '5,00 ₽')
    expectCard('Аренда', '10,00 ₽')
    expectCard('Хранение склада', '3,00 ₽')
    expectCard('Выведено владельцу', '40,00 ₽')
  })

  it('shows the period result and development costs, excluding owner withdrawals', () => {
    const upgrade: UpgradeOperation = {
      id: 'op-upgrade',
      type: 'upgrade',
      storeId: 'store-1',
      createdAt: '2026-01-15T10:00:00.000Z',
      amountCents: 2_000,
      fromStage: 'stall',
      toStage: 'shop',
      description: 'Открытие магазина',
    }
    const register: RegisterOperation = {
      id: 'op-register',
      type: 'register',
      storeId: 'store-1',
      createdAt: '2026-01-16T10:00:00.000Z',
      amountCents: 1_500,
      description: 'Дополнительная касса',
    }
    renderUi(
      <TotalsScreen
        {...createScreenProps({
          state: createTestSimulation({ operations: [...operations, upgrade, register] }),
        })}
      />,
    )

    // 180,00 − (50,00 + 10,00 + 3,00 + 20,00 + 15,00) = 82,00 ₽.
    // The 40,00 ₽ withdrawal is not subtracted: it is the owner's money, not an expense.
    expectCard('Результат периода', '82,00 ₽')
    expectCard('Развитие и оборудование', '35,00 ₽')
    expect(screen.getByText(/не вычитаются/)).toBeInTheDocument()
  })

  it('filters totals by store and resets the filter', async () => {
    const secondSale: SaleOperation = {
      ...sale,
      id: 'op-sale-2',
      storeId: 'store-2',
      totalRevenueCents: 5_000,
      unitPriceCents: 5_000,
      quantity: 1,
    }
    const state = createTestSimulation({
      operations: [sale, secondSale],
      stores: [
        { id: 'store-1', name: 'Ларёк №1', stockLots: [] },
        { id: 'store-2', name: 'Магазин №2', stockLots: [] },
      ],
    })
    const { user } = renderUi(<TotalsScreen {...createScreenProps({ state })} />)

    expectCard('Выручка (после налога)', '230,00 ₽')

    await pickSelectOption(user, 'Магазин №2')

    expectCard('Выручка (после налога)', '50,00 ₽')
    expect(screen.getByText(/за выбранный период и точку/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Сбросить' }))

    expectCard('Выручка (после налога)', '230,00 ₽')
    expect(screen.getByText(/Итоги за весь период/i)).toBeInTheDocument()
  })

  it('filters totals by period', async () => {
    const monthStart = dayjs().startOf('month')
    const insideSale: SaleOperation = {
      ...sale,
      id: 'op-sale-inside',
      createdAt: monthStart.add(9, 'day').add(10, 'hour').toISOString(),
    }
    const outsideSale: SaleOperation = {
      ...sale,
      id: 'op-sale-outside',
      createdAt: monthStart.add(2, 'month').add(9, 'day').toISOString(),
      totalRevenueCents: 5_000,
    }
    const state = createTestSimulation({ operations: [insideSale, outsideSale] })
    const { user } = renderUi(<TotalsScreen {...createScreenProps({ state })} />)

    expectCard('Выручка (после налога)', '230,00 ₽')

    await user.click(screen.getByPlaceholderText('Начало периода'))

    const startCell = await waitFor(() => {
      const cell = document.querySelector(
        `.ant-picker-cell[title="${monthStart.add(4, 'day').format('YYYY-MM-DD')}"]`,
      )
      expect(cell).not.toBeNull()
      return cell as HTMLElement
    })
    await user.click(startCell)
    await user.click(
      document.querySelector(
        `.ant-picker-cell[title="${monthStart.add(24, 'day').format('YYYY-MM-DD')}"]`,
      ) as HTMLElement,
    )

    await waitFor(() => expectCard('Выручка (после налога)', '180,00 ₽'))
    expect(screen.getByText(/за выбранный период и точку/i)).toBeInTheDocument()
  })

  it('confirms reconciliation when the cash ledger matches operations', () => {
    renderUi(
      <TotalsScreen
        {...createScreenProps({
          state: createTestSimulation({
            operations,
            cashLedger: ledger,
            companyCashCents: 107_700,
            ownerCashCents: 4_000,
          }),
        })}
      />,
    )

    expect(screen.getAllByText('Сверка: ок')).toHaveLength(2)
    expect(screen.getByText('Опорный остаток: 1 000,00 ₽')).toBeInTheDocument()
    expect(screen.getByText('Ожидаемо: 1 077,00 ₽')).toBeInTheDocument()
  })

  it('reports a cash discrepancy instead of hiding it', () => {
    renderUi(
      <TotalsScreen
        {...createScreenProps({
          state: createTestSimulation({
            operations,
            cashLedger: ledger,
            companyCashCents: 100_000,
            ownerCashCents: 4_000,
          }),
        })}
      />,
    )

    const companyCard = cardByTitle('Сверка счёта компании')
    expect(within(companyCard).getByText('Сверка: расхождение')).toBeInTheDocument()
    expect(within(companyCard).getByText(/^Расхождение:/)).toBeInTheDocument()

    const ownerCard = cardByTitle('Сверка средств владельца')
    expect(within(ownerCard).getByText('Сверка: ок')).toBeInTheDocument()
  })

  it('cannot verify legacy saves without a cash ledger', () => {
    renderUi(
      <TotalsScreen
        {...createScreenProps({
          state: createTestSimulation({ companyCashCents: 12_345, ownerCashCents: 500 }),
        })}
      />,
    )

    expect(screen.getAllByText('Сверка: нельзя проверить')).toHaveLength(2)
    expect(screen.getAllByText(/старого сейва без журнала кассы/i)).toHaveLength(2)
    expect(screen.getByText('Факт: 123,45 ₽')).toBeInTheDocument()
    expect(screen.getByText('Факт: 5,00 ₽')).toBeInTheDocument()
  })

  it('shows a per-product breakdown with sales, tax, purchase cost and duty', () => {
    renderUi(
      <TotalsScreen {...createScreenProps({ state: createTestSimulation({ operations }) })} />,
    )

    const table = screen.getByRole('table', { name: 'По товарам за период' })
    expect(within(table).getByText('Молоко')).toBeInTheDocument()
    expect(within(table).getByText('2')).toBeInTheDocument()
    expect(within(table).getByText('200,00 ₽')).toBeInTheDocument()
    expect(within(table).getByText('180,00 ₽')).toBeInTheDocument()
    expect(within(table).getByText('20,00 ₽')).toBeInTheDocument()
    expect(within(table).getByText('50,00 ₽')).toBeInTheDocument()
    expect(within(table).getByText('5,00 ₽')).toBeInTheDocument()
  })

  it('shows an empty product breakdown message without product operations', () => {
    renderUi(<TotalsScreen {...createScreenProps({ state: createTestSimulation() })} />)

    expect(screen.getByText('Нет операций по товарам за период')).toBeInTheDocument()
  })

  it('applies the store filter to the product breakdown', async () => {
    const bread = { id: 'prod-bread', name: 'Хлеб', costCents: 3_000, priceCents: 5_000 }
    const milkSale: SaleOperation = { ...sale, id: 'sale-milk', storeId: 'store-1' }
    const breadSale: SaleOperation = {
      ...sale,
      id: 'sale-bread',
      storeId: 'store-2',
      productId: bread.id,
      quantity: 1,
      unitPriceCents: 5_000,
      totalRevenueCents: 5_000,
      taxCents: 0,
    }
    const state = createTestSimulation({
      catalog: [milkProduct, bread],
      stores: [
        { id: 'store-1', name: 'Ларёк №1', stockLots: [] },
        { id: 'store-2', name: 'Магазин №2', stockLots: [] },
      ],
      operations: [milkSale, breadSale],
    })
    const { user } = renderUi(<TotalsScreen {...createScreenProps({ state })} />)

    const table = () => screen.getByRole('table', { name: 'По товарам за период' })
    expect(within(table()).getByText('Молоко')).toBeInTheDocument()
    expect(within(table()).getByText('Хлеб')).toBeInTheDocument()

    await pickSelectOption(user, 'Магазин №2')

    expect(within(table()).queryByText('Молоко')).not.toBeInTheDocument()
    expect(within(table()).getByText('Хлеб')).toBeInTheDocument()
  })

  it('compares net revenue with the previous period of equal length', async () => {
    const monthStart = dayjs().startOf('month')
    const currentSale: SaleOperation = {
      ...sale,
      id: 'sale-current',
      createdAt: monthStart.add(14, 'day').add(10, 'hour').toISOString(),
      quantity: 1,
      unitPriceCents: 15_000,
      totalRevenueCents: 15_000,
      taxCents: 0,
    }
    const previousSale: SaleOperation = {
      ...sale,
      id: 'sale-previous',
      createdAt: monthStart.subtract(1, 'day').add(12, 'hour').toISOString(),
      quantity: 1,
      unitPriceCents: 10_000,
      totalRevenueCents: 10_000,
      taxCents: 0,
    }
    const state = createTestSimulation({ operations: [currentSale, previousSale] })
    const { user } = renderUi(<TotalsScreen {...createScreenProps({ state })} />)

    expect(screen.queryByText(/к прошлому периоду/i)).not.toBeInTheDocument()

    await user.click(screen.getByPlaceholderText('Начало периода'))
    const startCell = await waitFor(() => {
      const cell = document.querySelector(
        `.ant-picker-cell[title="${monthStart.add(10, 'day').format('YYYY-MM-DD')}"]`,
      )
      expect(cell).not.toBeNull()
      return cell as HTMLElement
    })
    await user.click(startCell)
    await user.click(
      document.querySelector(
        `.ant-picker-cell[title="${monthStart.add(20, 'day').format('YYYY-MM-DD')}"]`,
      ) as HTMLElement,
    )

    await waitFor(() => expect(screen.getByText(/к прошлому периоду: \+50%/)).toBeInTheDocument())
  })
})
