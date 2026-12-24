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

  function spyOnMessage(kind: 'success' | 'error') {
    return vi
      .spyOn(message, kind)
      .mockReturnValue(Object.assign(() => undefined, { then: () => undefined }) as never)
  }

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
    // The temporary anchor must not stay in the document.
    expect(document.querySelector('a[download]')).toBeNull()
    // Revoking is deferred so the browser can start the download first.
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:test'))
  })

  it('reads an uploaded file and passes its JSON to onImport', async () => {
    const onImport = vi.fn(() => ({ ok: true }) as const)
    const success = spyOnMessage('success')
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
    expect(success).toHaveBeenCalledWith('Состояние импортировано')
  })

  it('shows the import error message when the JSON cannot be imported', async () => {
    const onImport = vi.fn(() => ({ ok: false, message: 'Неверный формат сохранения' }) as const)
    const error = spyOnMessage('error')
    const { container, user } = renderUi(
      <PersistControls onExport={() => '{}'} onImport={onImport} onReset={vi.fn()} />,
    )
    const input = container.querySelector('input[type="file"]')

    await user.upload(
      input as HTMLInputElement,
      new File(['{broken'], 'state.json', { type: 'application/json' }),
    )

    await waitFor(() => expect(error).toHaveBeenCalledWith('Неверный формат сохранения'))
  })

  it('asks for confirmation before resetting', async () => {
    const success = spyOnMessage('success')
    const onReset = vi.fn()
    const { user } = renderUi(
      <PersistControls onExport={() => '{}'} onImport={vi.fn()} onReset={onReset} />,
    )

    await user.click(screen.getByRole('button', { name: 'Сбросить состояние' }))

    expect(await screen.findByText('Сбросить состояние?')).toBeInTheDocument()
    expect(onReset).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Отмена' }))

    expect(onReset).not.toHaveBeenCalled()
    expect(success).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Сбросить состояние' }))
    await user.click(await screen.findByRole('button', { name: 'Сбросить' }))

    expect(onReset).toHaveBeenCalledTimes(1)
    expect(success).toHaveBeenCalledWith('Состояние сброшено')
  })
})
