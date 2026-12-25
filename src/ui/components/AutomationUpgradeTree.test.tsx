import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { buyAutomationUnlock, hasAutomationUnlock } from '@/domain/automationUnlocks'
import { createTestSimulation, createScreenProps } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { createOperationId } from '@/ui/constants'
import { AutomationUpgradeTree } from './AutomationUpgradeTree'

describe('AutomationUpgradeTree', () => {
  it('renders the automation upgrade tree with the core module', () => {
    const props = createScreenProps({ state: createTestSimulation() })

    renderUi(<AutomationUpgradeTree {...props} />)

    expect(screen.getByLabelText('Дерево улучшений автоматизации')).toBeInTheDocument()
    expect(screen.getByLabelText('Связи между улучшениями')).toBeInTheDocument()
    expect(screen.getByText('1С: Автоматизация')).toBeInTheDocument()
  })

  it('shows price and buy control for an affordable unlock', () => {
    const state = createTestSimulation({ companyCashCents: 10_000_000 })
    const props = createScreenProps({ state })

    renderUi(<AutomationUpgradeTree {...props} />)

    expect(screen.getAllByText('8 000,00 ₽').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Купить 1с: автоматизация/i })).toBeVisible()
  })

  it('calls domain action to buy onec-core when affordable', async () => {
    const state = createTestSimulation({ companyCashCents: 10_000_000 })
    const runDomainAction = vi.fn((recipe: (current: typeof state) => typeof state) => {
      recipe(state)
    })

    const { user } = renderUi(
      <AutomationUpgradeTree state={state} runDomainAction={runDomainAction} />,
    )

    const buyCore = screen.getByRole('button', { name: /Купить 1с: автоматизация/i })
    await user.click(buyCore)

    expect(runDomainAction).toHaveBeenCalledTimes(1)
    const next = runDomainAction.mock.calls[0]![0](state)
    expect(hasAutomationUnlock(next, 'onec-core')).toBe(true)
    expect(
      next.operations.some((op) => op.type === 'automation_unlock' && op.unlockId === 'onec-core'),
    ).toBe(true)
  })

  it('integrates buyAutomationUnlock with operation id factory', () => {
    const state = createTestSimulation({ companyCashCents: 5_000_000 })
    const at = '2027-01-01T12:00:00.000Z'
    const next = buyAutomationUnlock(state, 'onec-core', {
      at,
      operationId: createOperationId(),
    })
    expect(hasAutomationUnlock(next, 'onec-core')).toBe(true)
  })
})
