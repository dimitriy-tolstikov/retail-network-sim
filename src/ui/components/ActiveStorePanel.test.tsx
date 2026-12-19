import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { ActiveStorePanel } from './ActiveStorePanel'

describe('ActiveStorePanel', () => {
  it('shows store metrics without duplicating company cash', () => {
    const state = createTestSimulation({
      companyCashCents: 65_700,
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          stockLots: [
            { productId: 'prod-milk', quantity: 5 },
            { productId: 'prod-bread', quantity: 40 },
          ],
        },
      ],
    })

    renderUi(<ActiveStorePanel state={state} storeId="store-1" />)

    expect(screen.queryByLabelText('Деньги компании')).not.toBeInTheDocument()
    expect(screen.getByText('Остаток, шт.')).toBeInTheDocument()
    expect(screen.getByLabelText('Низкий остаток на точке Ларёк №1')).toHaveTextContent('1')
  })
})
