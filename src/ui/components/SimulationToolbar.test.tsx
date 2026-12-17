import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { simulateDays } from '@/domain'
import { SimulationToolbar } from './SimulationToolbar'

vi.mock('@/domain', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/domain')>()
  return {
    ...actual,
    simulateDays: vi.fn(actual.simulateDays),
  }
})

describe('SimulationToolbar', () => {
  it('advances the simulation by one day from the primary control', async () => {
    const runDomainAction = vi.fn(
      (action: (s: ReturnType<typeof createTestSimulation>) => unknown) => {
        action(createTestSimulation())
      },
    )
    const { user } = renderUi(<SimulationToolbar runDomainAction={runDomainAction} />)

    await user.click(screen.getByRole('button', { name: 'Следующий день' }))

    expect(runDomainAction).toHaveBeenCalledTimes(1)
    expect(simulateDays).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ days: 1 }),
    )
  })
})
