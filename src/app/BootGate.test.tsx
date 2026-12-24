import { screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BootResult } from './boot'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { BootGate } from './BootGate'

describe('BootGate', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  })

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

  it('shows no warning for a normal boot', async () => {
    const boot = () => Promise.resolve({ state: createTestSimulation() })

    renderUi(<BootGate boot={boot}>{() => <p>Готово</p>}</BootGate>)

    expect(await screen.findByText('Готово')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows a warning with the backup location and downloads the raw save', async () => {
    const createObjectURL = vi.fn((_blob: Blob | MediaSource) => 'blob:backup')
    const revokeObjectURL = vi.fn()
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = revokeObjectURL
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const boot = (): Promise<BootResult> =>
      Promise.resolve({
        state: createTestSimulation(),
        warning: {
          kind: 'invalid-save',
          reason: 'Unsupported storage schema version: 6',
          raw: '{"version":6}',
          backupKey: 'retail-network-sim:state:backup',
          backupSaved: true,
        },
      })

    const { user } = renderUi(<BootGate boot={boot}>{() => <p>Готово</p>}</BootGate>)

    expect(await screen.findByText('Готово')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/Unsupported storage schema version: 6/)
    expect(screen.getByRole('alert')).toHaveTextContent(/retail-network-sim:state:backup/)

    await user.click(screen.getByRole('button', { name: 'Скачать резервную копию' }))

    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(anchorClick).toHaveBeenCalledTimes(1)
    expect(document.querySelector('a[download]')).toBeNull()
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:backup'))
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
