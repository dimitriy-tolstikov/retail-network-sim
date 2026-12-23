import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { SimulationState } from '@/domain'
import { bootSimulator } from './boot'

export interface BootGateProps {
  children: (state: SimulationState) => ReactNode
  /** Fallback when there is no saved state. */
  initialState?: SimulationState
  /** Boot work override, used by tests. */
  boot?: () => Promise<SimulationState>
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

/**
 * Holds the interface back until the startup work is done, so the user never
 * sees a half-built screen or a frozen frame while the city map is generated.
 */
export function BootGate({ children, initialState, boot }: BootGateProps) {
  const [state, setState] = useState<SimulationState | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // Keep the fallback out of effect dependencies: callers may pass a new object
  // on every render and would otherwise restart the boot in a loop.
  const initialStateRef = useRef(initialState)

  useEffect(() => {
    let active = true
    const run =
      boot ?? (() => bootSimulator({ initialState: initialStateRef.current }).then((r) => r.state))

    run().then(
      (next) => {
        if (active) {
          setState(next)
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

  if (state === null) {
    return <BootLoadingScreen />
  }

  return <>{children(state)}</>
}
