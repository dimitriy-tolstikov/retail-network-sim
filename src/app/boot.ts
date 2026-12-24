import { createInitialState, ensureCityMap, type SimulationState } from '@/domain'
import {
  STORAGE_BACKUP_KEY,
  backupStateRaw,
  loadStateResult,
  type LoadStateResult,
} from '@/storage/persistence'

export interface BootOptions {
  /** Fallback when there is no saved state (used by tests and embeds). */
  initialState?: SimulationState
  /** Resolves after the browser had a chance to paint the loader. */
  waitForPaint?: () => Promise<void>
  /** Resolves when web fonts are ready. */
  waitForFonts?: () => Promise<void>
}

export interface BootWarning {
  kind: 'invalid-save'
  /** Validation error explaining why the save was rejected. */
  reason: string
  /** Raw payload, kept so the user can download it even without storage. */
  raw: string
  /** localStorage key the payload is copied to. */
  backupKey: string
  /** Whether the raw payload made it into the backup key. */
  backupSaved: boolean
}

export interface BootResult {
  state: SimulationState
  /** Set when a save existed but could not be loaded. */
  warning?: BootWarning
}

function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve())
      return
    }
    setTimeout(resolve, 0)
  })
}

function fontsReady(): Promise<void> {
  if (typeof document === 'undefined') {
    return Promise.resolve()
  }
  const fonts = document.fonts
  if (!fonts || typeof fonts.ready?.then !== 'function') {
    return Promise.resolve()
  }
  return fonts.ready.then(() => undefined)
}

function loadSavedState(): LoadStateResult | null {
  try {
    return loadStateResult()
  } catch {
    // Storage can be unavailable (privacy mode, disabled cookies). Let the app
    // start in memory: saving will surface a clear error if it also fails.
    return null
  }
}

/**
 * Resolves the state the simulator starts from and reports whether an existing
 * save was unreadable. An invalid save is copied to the backup key first; the
 * original stays untouched until the user performs an action.
 */
export function resolveBootOutcome(initialState?: SimulationState): BootResult {
  const saved = loadSavedState()

  if (saved?.kind === 'ok') {
    return { state: ensureCityMap(saved.state) }
  }

  if (saved?.kind === 'invalid') {
    let backupSaved = false
    try {
      backupStateRaw(saved.raw)
      backupSaved = true
    } catch {
      // Quota or privacy mode: keep the raw payload in the warning so it can
      // still be downloaded manually.
    }
    return {
      state: ensureCityMap(initialState ?? createInitialState()),
      warning: {
        kind: 'invalid-save',
        reason: saved.reason,
        raw: saved.raw,
        backupKey: STORAGE_BACKUP_KEY,
        backupSaved,
      },
    }
  }

  return { state: ensureCityMap(initialState ?? createInitialState()) }
}

/**
 * Resolves the state the simulator starts from: the saved one when present,
 * otherwise the fallback or a fresh simulation. Also completes the city map,
 * which is the expensive part of startup for legacy saves.
 */
export function resolveBootState(initialState?: SimulationState): SimulationState {
  return resolveBootOutcome(initialState).state
}

/**
 * Startup work hidden behind the loading screen: give the loader a painted
 * frame, prepare the simulation state (storage parse + city generation) and
 * wait for fonts so the first interface render uses final metrics.
 */
export async function bootSimulator(options: BootOptions = {}): Promise<BootResult> {
  await (options.waitForPaint ?? nextPaint)()
  const result = resolveBootOutcome(options.initialState)
  await (options.waitForFonts ?? fontsReady)()
  return result
}
