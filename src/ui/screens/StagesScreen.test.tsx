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
    expect(within(shop).getByText(/1\s*000\s*000|1000000/)).toBeInTheDocument()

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

  it('enables upgrade on the next inactive stage when cash is enough', async () => {
    const rich = createTestSimulation({
      companyCashCents: SHOP_UPGRADE_COST_CENTS,
    })
    const runDomainAction = vi.fn((fn) => fn(rich))
    const { user } = renderUi(
      <StagesScreen {...createScreenProps({ state: rich, runDomainAction })} />,
    )

    const shop = screen.getByRole('region', { name: 'Магазин' })
    const button = within(shop).getByRole('button', { name: /активировать|оплатить/i })
    expect(button).toBeEnabled()

    await user.click(button)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getAllByText(/карте/i).length).toBeGreaterThan(0)
    expect(runDomainAction).not.toHaveBeenCalled()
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
