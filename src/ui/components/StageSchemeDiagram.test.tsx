import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { StageSchemeDiagram } from './StageSchemeDiagram'
import { stallWideLayout } from './stageSchemeLayout'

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

describe('stallWideLayout', () => {
  it('aligns inbound to warehouse mid and stacks company above owner', () => {
    const layout = stallWideLayout(5)

    expect(layout.inboundY + 36).toBe(layout.warehouseMidY)
    expect(layout.companyY).toBeLessThan(layout.ownerY)
    expect((layout.companyY + layout.ownerY + 72) / 2).toBe(layout.warehouseMidY)

    expect(layout.inboundPath).toMatch(/^M170 \d+(\.\d+)? L200 \d+(\.\d+)?$/)
    const [, inboundY1, inboundY2] = layout.inboundPath.match(
      /^M170 (\d+(?:\.\d+)?) L200 (\d+(?:\.\d+)?)$/,
    )!
    expect(inboundY1).toBe(inboundY2)

    expect(layout.companyPath).toMatch(/^M520 \d+(\.\d+)? L560 \d+(\.\d+)?$/)
    expect(layout.ownerPath).toMatch(/^M520 \d+(\.\d+)? L560 \d+(\.\d+)?$/)
  })
})
