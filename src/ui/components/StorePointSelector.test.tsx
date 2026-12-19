import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { StorePointSelector } from './StorePointSelector'

describe('StorePointSelector', () => {
  it('is hidden when there is only one store', () => {
    renderUi(
      <StorePointSelector state={createTestSimulation()} value="store-1" onChange={vi.fn()} />,
    )

    expect(screen.queryByRole('group', { name: 'Выбор точки сети' })).not.toBeInTheDocument()
  })

  it('shows picker when there are multiple stores', () => {
    renderUi(
      <StorePointSelector
        state={createTestSimulation({
          stores: [
            { id: 'store-1', name: 'Ларёк №1', stockLots: [] },
            { id: 'store-2', name: 'Ларёк №2', stockLots: [] },
          ],
        })}
        value="store-1"
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByRole('group', { name: 'Выбор точки сети' })).toBeInTheDocument()
    expect(screen.getByText('Ларёк №1')).toBeInTheDocument()
    expect(screen.getByText('Ларёк №2')).toBeInTheDocument()
  })
})
