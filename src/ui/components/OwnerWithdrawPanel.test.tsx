import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DomainError, type SimulationState } from '@/domain'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { OwnerWithdrawPanel } from './OwnerWithdrawPanel'

function renderPanel(state: SimulationState) {
  let nextState: SimulationState | undefined
  const runDomainAction = vi.fn((action: (current: SimulationState) => SimulationState) => {
    nextState = action(state)
  })
  const result = renderUi(
    <OwnerWithdrawPanel state={state} runDomainAction={runDomainAction} activeStoreId="store-1" />,
  )
  return {
    ...result,
    runDomainAction,
    getNextState: () => nextState,
  }
}

describe('OwnerWithdrawPanel', () => {
  it('moves the withdrawn amount from company cash to the owner', async () => {
    const { user, getNextState } = renderPanel(
      createTestSimulation({ companyCashCents: 500_000, ownerCashCents: 2_000 }),
    )

    await user.click(screen.getByRole('button', { name: 'Вывести средства' }))

    const next = getNextState()
    expect(next?.companyCashCents).toBe(499_000)
    expect(next?.ownerCashCents).toBe(3_000)
    expect(next?.operations.at(-1)).toMatchObject({
      type: 'withdraw',
      storeId: 'store-1',
      amountCents: 1_000,
    })
  })

  it('rejects a withdrawal larger than the company cash', async () => {
    const state = createTestSimulation({ companyCashCents: 500 })
    let error: unknown
    const runDomainAction = vi.fn((action: (current: SimulationState) => SimulationState) => {
      try {
        action(state)
      } catch (caught) {
        error = caught
      }
    })
    const { user } = renderUi(
      <OwnerWithdrawPanel
        state={state}
        runDomainAction={runDomainAction}
        activeStoreId="store-1"
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Вывести средства' }))

    expect(runDomainAction).toHaveBeenCalledTimes(1)
    expect(error).toBeInstanceOf(DomainError)
    expect((error as DomainError).code).toBe('INSUFFICIENT_CASH')
  })

  it('withdraws the amount typed into the input', async () => {
    const { user, getNextState } = renderPanel(createTestSimulation({ companyCashCents: 500_000 }))

    const input = screen.getByLabelText('Сумма вывода')
    await user.click(input)
    await user.keyboard('{Control>}a{/Control}{Backspace}')
    await user.type(input, '25')
    await user.click(screen.getByRole('button', { name: 'Вывести средства' }))

    expect(getNextState()?.operations.at(-1)).toMatchObject({ amountCents: 2_500 })
  })
})
