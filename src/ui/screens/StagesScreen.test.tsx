import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SHOP_UPGRADE_COST_CENTS } from '@/domain'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { StagesScreen } from './StagesScreen'

describe('StagesScreen', () => {
  it('renders three stage blocks with unlocks and requirements', () => {
    renderUi(
      <StagesScreen
        state={createTestSimulation()}
        runDomainAction={vi.fn()}
        onNavigate={vi.fn()}
      />,
    )

    expect(screen.getByRole('region', { name: 'Ларёк' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Магазин' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Сеть' })).toBeInTheDocument()

    const shop = screen.getByRole('region', { name: 'Магазин' })
    expect(within(shop).getByText(/расширенный ассортимент/i)).toBeInTheDocument()
    expect(within(shop).getByText(/1\s*000\s*000|1000000/)).toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Купить кассу' })).toBeInTheDocument()
  })

  it('enables upgrade on the next inactive stage when cash is enough', async () => {
    const rich = createTestSimulation({
      stores: [
        {
          id: 'store-1',
          name: 'Ларёк №1',
          cashCents: SHOP_UPGRADE_COST_CENTS,
          stock: [],
        },
      ],
    })
    const runDomainAction = vi.fn((fn) => fn(rich))
    const { user } = renderUi(
      <StagesScreen state={rich} runDomainAction={runDomainAction} onNavigate={vi.fn()} />,
    )

    const shop = screen.getByRole('region', { name: 'Магазин' })
    const button = within(shop).getByRole('button', { name: /активировать|оплатить/i })
    expect(button).toBeEnabled()

    await user.click(button)
    expect(runDomainAction).toHaveBeenCalled()
  })

  it('disables upgrade button when requirements are not met', () => {
    renderUi(
      <StagesScreen
        state={createTestSimulation({
          stores: [{ id: 'store-1', name: 'Ларёк №1', cashCents: 100, stock: [] }],
        })}
        runDomainAction={vi.fn()}
        onNavigate={vi.fn()}
      />,
    )

    const shop = screen.getByRole('region', { name: 'Магазин' })
    expect(within(shop).getByRole('button', { name: /активировать|оплатить/i })).toBeDisabled()
  })
})
