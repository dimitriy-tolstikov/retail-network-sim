import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { createScreenProps } from '@/test/fixtures'
import { AdaptationScreen } from './AdaptationScreen'

describe('AdaptationScreen', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('renders global economy controls and editable demand fields', async () => {
    const state = createTestSimulation()
    const runDomainAction = vi.fn((recipe: (current: typeof state) => typeof state) => {
      recipe(state)
    })

    const { user } = renderUi(
      <AdaptationScreen {...createScreenProps({ state, runDomainAction })} />,
    )

    expect(screen.getByLabelText('НДС с продажи')).toBeInTheDocument()
    expect(screen.getByLabelText('Множитель стоимости этапов')).toBeInTheDocument()

    const table = screen.getByRole('table', { name: 'Адаптация' })
    const baselineInput = within(table).getByLabelText(/Базовый спрос Молоко/i)
    await user.click(baselineInput)
    await user.keyboard('{Control>}a{/Control}{Backspace}25')

    expect(runDomainAction).toHaveBeenCalled()
  })

  it('rounds displayed demand multipliers and prices to two decimals', () => {
    const base = createTestSimulation()
    const state = createTestSimulation({
      catalog: [{ ...base.catalog[0]!, priceCents: 10_020 }],
      adaptation: {
        ...base.adaptation,
        demandMultipliers: { 'prod-milk': 1.55292171 },
        marketPriceCents: { 'prod-milk': 12_345.678 },
      },
    })

    renderUi(<AdaptationScreen {...createScreenProps({ state })} />)

    expect(screen.getByLabelText('Множитель спроса Молоко')).toHaveValue('1.55')
    expect(screen.getByLabelText('Рыночная цена Молоко')).toHaveValue('123.46')
    expect(screen.getByLabelText('Наш ценник Молоко')).toHaveValue('100.20')
  })

  it('shows the sales history that drove each SKU multiplier', () => {
    const base = createTestSimulation()
    const state = createTestSimulation({
      salesRolling: { 'prod-milk': [4, 6, 5] },
      adaptation: { ...base.adaptation, demandMultipliers: { 'prod-milk': 1.25 } },
    })

    renderUi(<AdaptationScreen {...createScreenProps({ state })} />)

    const table = screen.getByRole('table', { name: 'Адаптация' })
    expect(within(table).getByText('3 дн.')).toBeInTheDocument()
    expect(within(table).getByText('15 шт. · 5/день')).toBeInTheDocument()
    expect(within(table).getByText('5 → ×1.25')).toBeInTheDocument()
  })

  it('asks for confirmation before resetting adaptation', async () => {
    const state = createTestSimulation()
    const runDomainAction = vi.fn()
    const { user } = renderUi(
      <AdaptationScreen {...createScreenProps({ state, runDomainAction })} />,
    )

    await user.click(screen.getByRole('button', { name: 'Сбросить адаптацию' }))
    await user.click(await screen.findByRole('button', { name: 'Отмена' }))
    expect(runDomainAction).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Сбросить адаптацию' }))
    const confirmButtons = await screen.findAllByRole('button', { name: 'Сбросить' })
    await user.click(confirmButtons[confirmButtons.length - 1]!)
    expect(runDomainAction).toHaveBeenCalledTimes(1)
  })

  it('shows the debug cheat codes card only in development', () => {
    const state = createTestSimulation()
    const { unmount } = renderUi(<AdaptationScreen {...createScreenProps({ state })} />)
    expect(screen.getByText('Отладка: чит-коды')).toBeInTheDocument()
    unmount()

    vi.stubEnv('DEV', false)
    renderUi(<AdaptationScreen {...createScreenProps({ state })} />)
    expect(screen.queryByText('Отладка: чит-коды')).not.toBeInTheDocument()
  })
})
