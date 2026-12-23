import { screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '@/storage'
import { renderUi } from '@/test/render'
import { ErrorBoundary } from './ErrorBoundary'

function ThrowingChild(): never {
  throw new Error('boom: render failed')
}

const originalCreateObjectURL = URL.createObjectURL
const originalRevokeObjectURL = URL.revokeObjectURL

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    if (originalCreateObjectURL) {
      URL.createObjectURL = originalCreateObjectURL
    } else {
      delete (URL as Partial<typeof URL>).createObjectURL
    }
    if (originalRevokeObjectURL) {
      URL.revokeObjectURL = originalRevokeObjectURL
    } else {
      delete (URL as Partial<typeof URL>).revokeObjectURL
    }
  })

  it('shows a friendly Russian fallback instead of a white screen', () => {
    renderUi(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>,
    )

    expect(screen.getByText('Приложение остановилось из-за ошибки')).toBeInTheDocument()
    expect(screen.getByText(/может быть повреждено/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Перезагрузить' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Скачать сохранённое состояние' })).toBeDisabled()
    expect(screen.queryByText(/boom: render failed/)).not.toBeInTheDocument()
  })

  it('calls onReload when the reload button is clicked', async () => {
    const onReload = vi.fn()
    const { user } = renderUi(
      <ErrorBoundary onReload={onReload}>
        <ThrowingChild />
      </ErrorBoundary>,
    )

    await user.click(screen.getByRole('button', { name: 'Перезагрузить' }))

    expect(onReload).toHaveBeenCalledTimes(1)
  })

  it('downloads the raw saved state from localStorage as JSON', async () => {
    const savedEnvelope = '{"version":5,"savedAt":"2024-01-01T00:00:00.000Z","state":{}}'
    localStorage.setItem(STORAGE_KEY, savedEnvelope)
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:backup')
    const revokeObjectURL = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectURL,
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectURL,
    })
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined)

    const { user } = renderUi(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>,
    )

    await user.click(screen.getByRole('button', { name: 'Скачать сохранённое состояние' }))

    expect(createObjectURL).toHaveBeenCalledTimes(1)
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob
    expect(await readBlob(blob)).toBe(savedEnvelope)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:backup')
  })
})
