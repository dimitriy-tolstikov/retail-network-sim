import { screen, waitFor } from '@testing-library/react'
import { message } from 'antd'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderUi } from '@/test/render'
import { PersistControls } from './PersistControls'

describe('PersistControls', () => {
  const createObjectURL = vi.fn((_blob: Blob | MediaSource) => 'blob:test')
  const revokeObjectURL = vi.fn()

  beforeEach(() => {
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = revokeObjectURL
  })

  afterEach(() => {
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
    vi.restoreAllMocks()
    createObjectURL.mockClear()
    revokeObjectURL.mockClear()
  })

  it('exports state as a downloaded JSON blob', async () => {
    const onExport = vi.fn(() => '{"stage":"stall"}')
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined)
    const { user } = renderUi(
      <PersistControls onExport={onExport} onImport={vi.fn()} onReset={vi.fn()} />,
    )

    await user.click(screen.getByRole('button', { name: 'Экспорт JSON' }))

    expect(onExport).toHaveBeenCalledTimes(1)
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(createObjectURL.mock.calls[0]?.[0]).toBeInstanceOf(Blob)
    expect(anchorClick).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test')
  })

  it('reads an uploaded file and passes its JSON to onImport', async () => {
    const onImport = vi.fn()
    const { container, user } = renderUi(
      <PersistControls onExport={() => '{}'} onImport={onImport} onReset={vi.fn()} />,
    )
    const input = container.querySelector('input[type="file"]')
    expect(input).not.toBeNull()

    await user.upload(
      input as HTMLInputElement,
      new File(['{"stage":"shop"}'], 'state.json', { type: 'application/json' }),
    )

    await waitFor(() => expect(onImport).toHaveBeenCalledWith('{"stage":"shop"}'))
  })

  it('asks for confirmation before resetting through the callback', async () => {
    const success = vi
      .spyOn(message, 'success')
      .mockReturnValue(Object.assign(() => undefined, { then: () => undefined }) as never)
    const onReset = vi.fn()
    const { user } = renderUi(
      <PersistControls onExport={() => '{}'} onImport={vi.fn()} onReset={onReset} />,
    )

    await user.click(screen.getByRole('button', { name: 'Сбросить состояние' }))

    expect(onReset).toHaveBeenCalledTimes(1)
    expect(success).toHaveBeenCalledWith('Состояние сброшено')
  })
})
