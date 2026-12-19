import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { createScreenProps } from '@/test/fixtures'
import { AdaptationScreen } from './AdaptationScreen'

describe('AdaptationScreen', () => {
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
})
