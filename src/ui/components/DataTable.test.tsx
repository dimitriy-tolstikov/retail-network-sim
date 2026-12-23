import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderUi } from '@/test/render'
import { DataTable } from './DataTable'

interface Row {
  key: string
  name: string
}

const columns = [{ title: 'Товар', dataIndex: 'name', key: 'name' }]

function rows(count: number): Row[] {
  return Array.from({ length: count }, (_, index) => ({
    key: `row-${index + 1}`,
    name: `Товар ${index + 1}`,
  }))
}

describe('DataTable', () => {
  it('labels the table for assistive tech', () => {
    renderUi(
      <DataTable
        tableAriaLabel="Тестовая таблица"
        pagination={false}
        columns={columns}
        dataSource={rows(3)}
      />,
    )

    const table = screen.getByRole('table', { name: 'Тестовая таблица' })
    expect(within(table).getByText('Товар 1')).toBeInTheDocument()
  })

  it('paginates rows and switches pages', async () => {
    const { user } = renderUi(
      <DataTable
        tableAriaLabel="Тестовая таблица"
        pagination={{ pageSize: 10 }}
        columns={columns}
        dataSource={rows(25)}
      />,
    )
    const table = screen.getByRole('table', { name: 'Тестовая таблица' })
    expect(within(table).getAllByRole('row')).toHaveLength(11) // header + 10
    expect(within(table).getByText('Товар 10')).toBeInTheDocument()
    expect(within(table).queryByText('Товар 11')).not.toBeInTheDocument()

    const pagination = document.querySelector('.ant-pagination') as HTMLElement
    await user.click(within(pagination).getByText('2'))

    expect(within(table).getByText('Товар 11')).toBeInTheDocument()
    expect(within(table).queryByText('Товар 10')).not.toBeInTheDocument()
  })

  it('shows the configured empty state', () => {
    renderUi(
      <DataTable
        tableAriaLabel="Пустая таблица"
        pagination={false}
        columns={columns}
        dataSource={[]}
        locale={{ emptyText: 'Пока ничего нет' }}
      />,
    )

    expect(screen.getByText('Пока ничего нет')).toBeInTheDocument()
  })
})
