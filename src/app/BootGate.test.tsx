import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { BootGate } from './BootGate'

describe('BootGate', () => {
  it('shows the loading screen until the boot work finishes', async () => {
    let finishBoot: ((state: ReturnType<typeof createTestSimulation>) => void) | undefined
    const boot = () =>
      new Promise<ReturnType<typeof createTestSimulation>>((resolve) => {
        finishBoot = resolve
      })

    renderUi(<BootGate boot={boot}>{(state) => <p>Готово: {state.companyCashCents}</p>}</BootGate>)

    expect(screen.getByRole('status', { name: 'Загрузка симулятора' })).toBeInTheDocument()
    expect(screen.queryByText(/Готово/)).not.toBeInTheDocument()

    finishBoot?.(createTestSimulation({ companyCashCents: 42 }))

    expect(await screen.findByText('Готово: 42')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Загрузка симулятора' })).not.toBeInTheDocument()
  })

  it('shows an error screen and retries the boot work', async () => {
    const boot = vi
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(createTestSimulation())

    const { user } = renderUi(<BootGate boot={boot}>{() => <p>Готово</p>}</BootGate>)

    expect(await screen.findByRole('alert')).toHaveTextContent(/Не удалось запустить симулятор/)

    await user.click(screen.getByRole('button', { name: 'Попробовать снова' }))

    expect(await screen.findByText('Готово')).toBeInTheDocument()
    expect(boot).toHaveBeenCalledTimes(2)
  })
})
