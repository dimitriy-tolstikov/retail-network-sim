import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button, Result, Space, Typography } from 'antd'
import { STORAGE_KEY } from '@/storage'

const BACKUP_FILE_NAME = 'retail-network-sim-state.json'

export interface ErrorBoundaryProps {
  children: ReactNode
  /** Overrides page reload; used by tests. */
  onReload?: () => void
}

interface ErrorBoundaryState {
  hasError: boolean
}

function readSavedState(): string | null {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null
  } catch {
    return null
  }
}

function downloadSavedState(contents: string): void {
  const blob = new Blob([contents], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = BACKUP_FILE_NAME
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function ErrorFallback({ onReload }: { onReload?: () => void }) {
  const savedState = readSavedState()

  return (
    <Result
      status="error"
      title="Приложение остановилось из-за ошибки"
      subTitle="Перезагрузите страницу. Сохранённое состояние в браузере может быть повреждено, поэтому перед перезагрузкой скачайте его копию."
      extra={
        <Space wrap>
          <Button type="primary" onClick={onReload ?? (() => window.location.reload())}>
            Перезагрузить
          </Button>
          <Button
            disabled={savedState === null}
            onClick={() => {
              if (savedState !== null) {
                downloadSavedState(savedState)
              }
            }}
          >
            Скачать сохранённое состояние
          </Button>
        </Space>
      }
    >
      <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
        Если ошибка повторяется, скачайте состояние, сбросьте данные сайта и импортируйте JSON
        обратно в настройках симулятора.
      </Typography.Paragraph>
    </Result>
  )
}

/**
 * Catches render errors in the app tree and shows a recovery screen instead of
 * a white page. The error stack is intentionally not rendered to users.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Необработанная ошибка интерфейса', error, info.componentStack)
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return <ErrorFallback onReload={this.props.onReload} />
    }
    return this.props.children
  }
}
