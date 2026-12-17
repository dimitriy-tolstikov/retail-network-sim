import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { StageSchemeDiagram } from './StageSchemeDiagram'

describe('StageSchemeDiagram', () => {
  it('renders wide and narrow layouts for the stall stage', () => {
    renderUi(<StageSchemeDiagram state={createTestSimulation()} />)

    expect(screen.getByLabelText('Схема сети')).toBeInTheDocument()
    expect(screen.getByText(/1 касса \+ 1 склад/)).toBeInTheDocument()
    expect(document.querySelector('[data-scheme-layout="wide"]')).not.toBeNull()
    expect(document.querySelector('[data-scheme-layout="narrow"]')).not.toBeNull()
  })

  it('stacks inbound, register, warehouse and owner in the narrow layout', () => {
    renderUi(
      <StageSchemeDiagram
        state={createTestSimulation({
          pendingOrders: [
            {
              id: 'po-1',
              storeId: 'store-1',
              productId: 'prod-milk',
              quantity: 2,
              unitCostCents: 80,
              totalCostCents: 160,
              placedOnDay: 1,
              arriveOnDay: 2,
            },
          ],
        })}
      />,
    )

    const narrow = document.querySelector('[data-scheme-layout="narrow"]')
    expect(narrow).not.toBeNull()
    expect(narrow?.textContent).toMatch(/Поставки/)
    expect(narrow?.textContent).toMatch(/Касса/)
    expect(narrow?.textContent).toMatch(/Склад|СКЛАД/)
    expect(narrow?.textContent).toMatch(/Владелец/)
    expect(narrow?.textContent).toMatch(/в пути:\s*1/)
  })
})
