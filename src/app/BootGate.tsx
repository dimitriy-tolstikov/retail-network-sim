import { Alert, Button, Space } from 'antd'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { SimulationState } from '@/domain'
import { bootSimulator, type BootResult } from './boot'

export interface BootGateProps {
  children: (state: SimulationState) => ReactNode
  /** Fallback when there is no saved state. */
  initialState?: SimulationState
  /** Boot work override, used by tests. */
  boot?: () => Promise<BootResult | SimulationState>
}

/** Simple full-page loader shown before the interface is ready. */
export function BootLoadingScreen() {
  return (
    <div className="boot-screen" role="status" aria-live="polite" aria-label="Загрузка симулятора">
      <div className="boot-spinner" aria-hidden="true" />
      <p className="boot-title">Симулятор розничной сети</p>
      <p className="boot-hint">Загружаем данные и строим карту города…</p>
    </div>
  )
}

function toBootResult(value: BootResult | SimulationState): BootResult {
  return 'state' in value ? value : { state: value }
}

/**
 * Saves the backup JSON as a file download. The anchor must be in the DOM for
 * the click to count as a user download, and the object URL is revoked later so
 * the browser has time to start reading it.
 */
function downloadJsonFile(filename: string, json: string): void {
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/**
 * Holds the interface back until the startup work is done, so the user never
 * sees a half-built screen or a frozen frame while the city map is generated.
 */
export function BootGate({ children, initialState, boot }: BootGateProps) {
  const [result, setResult] = useState<BootResult | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // Keep the fallback out of effect dependencies: callers may pass a new object
  // on every render and would otherwise restart the boot in a loop.
  const initialStateRef = useRef(initialState)

  useEffect(() => {
    let active = true
    const run =
      boot ?? (() => bootSimulator({ initialState: initialStateRef.current }).then(toBootResult))

    run().then(
      (next) => {
        if (active) {
          setResult(toBootResult(next))
        }
      },
      () => {
        if (active) {
          setFailed(true)
        }
      },
    )

    return () => {
      active = false
    }
  }, [boot, attempt])

  if (failed) {
    return (
      <div className="boot-screen" role="alert">
        <p className="boot-title">Не удалось запустить симулятор</p>
        <p className="boot-hint">Данные в браузере не изменены. Попробуйте ещё раз.</p>
        <button
          type="button"
          className="boot-retry"
          onClick={() => {
            setFailed(false)
            setAttempt((n) => n + 1)
          }}
        >
          Попробовать снова
        </button>
      </div>
    )
  }

  if (result === null) {
    return <BootLoadingScreen />
  }

  const warning = result.warning

  return (
    <>
      {warning ? (
        <Alert
          type="warning"
          showIcon
          role="alert"
          style={{ marginBottom: 16 }}
          title="Старое сохранение не удалось загрузить"
          description={
            <Space orientation="vertical" size={2}>
              <span>{warning.reason}</span>
              <span>
                {warning.backupSaved
                  ? `Резервная копия сохранена в localStorage по ключу «${warning.backupKey}».`
                  : 'Не удалось сохранить резервную копию автоматически. Скачайте её кнопкой «Скачать резервную копию».'}
              </span>
              <span>Симулятор запущен с новым состоянием. Оригинал не изменён.</span>
            </Space>
          }
          action={
            <Button
              size="small"
              onClick={() => downloadJsonFile('retail-network-sim-backup.json', warning.raw)}
            >
              Скачать резервную копию
            </Button>
          }
        />
      ) : null}
      {children(result.state)}
    </>
  )
}
