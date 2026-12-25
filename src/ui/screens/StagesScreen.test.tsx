import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SHOP_UPGRADE_COST_CENTS } from '@/domain'
import { createScreenProps, createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { StagesScreen } from './StagesScreen'

describe('StagesScreen', () => {
  it('renders three stage blocks with unlocks and requirements', () => {
    renderUi(<StagesScreen {...createScreenProps({ state: createTestSimulation() })} />)

    expect(screen.getByRole('region', { name: 'Ларёк' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Магазин' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Сеть' })).toBeInTheDocument()

    const shop = screen.getByRole('region', { name: 'Магазин' })
    expect(within(shop).getByText(/расширенный ассортимент/i)).toBeInTheDocument()
    expect(within(shop).getAllByText(/45\s*000|45000/).length).toBeGreaterThan(0)
    expect(within(shop).getAllByText(/площадка|площадку/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/аренда/i).length).toBeGreaterThan(0)

    expect(screen.queryByRole('button', { name: 'Купить кассу' })).not.toBeInTheDocument()
    expect(screen.getByText(/оборудование откроется после перехода/i)).toBeInTheDocument()
  })

  it('shows buy register on shop stage', () => {
    renderUi(
      <StagesScreen
        {...createScreenProps({
          state: createTestSimulation({ stage: 'shop', cashRegisters: 2 }),
        })}
      />,
    )
    expect(screen.getByRole('button', { name: 'Купить кассу' })).toBeInTheDocument()
  })

  it('offers buying the plot first, then paying the stage fee', async () => {
    const rich = createTestSimulation({
      companyCashCents: SHOP_UPGRADE_COST_CENTS + 2_000_000,
    })
    const runDomainAction = vi.fn((fn) => fn(rich))
    const { user } = renderUi(
      <StagesScreen {...createScreenProps({ state: rich, runDomainAction })} />,
    )

    const shop = screen.getByRole('region', { name: 'Магазин' })
    const buyButton = within(shop).getByRole('button', { name: /купить площадку/i })
    expect(buyButton).toBeEnabled()
    expect(within(shop).getByRole('button', { name: /оплатить переход/i })).toBeDisabled()

    await user.click(buyButton)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(runDomainAction).not.toHaveBeenCalled()
  })

  it('enables the stage-fee button once the plot is bought', () => {
    const rich = createTestSimulation({
      companyCashCents: SHOP_UPGRADE_COST_CENTS,
      purchasedPlacement: {
        position: { x: 1, y: 1 },
        mode: 'greenfield',
        costCents: 2_000_000,
        purchasedOnDay: 5,
        forStage: 'shop',
      },
    })
    renderUi(<StagesScreen {...createScreenProps({ state: rich })} />)

    const shop = screen.getByRole('region', { name: 'Магазин' })
    expect(within(shop).getByRole('button', { name: /оплатить переход/i })).toBeEnabled()
    expect(within(shop).queryByRole('button', { name: /купить площадку/i })).not.toBeInTheDocument()
  })

  it('disables upgrade button when requirements are not met', () => {
    renderUi(
      <StagesScreen
        {...createScreenProps({
          state: createTestSimulation({ companyCashCents: 100 }),
        })}
      />,
    )

    const shop = screen.getByRole('region', { name: 'Магазин' })
    expect(within(shop).getByRole('button', { name: /активировать|оплатить/i })).toBeDisabled()
  })
})
