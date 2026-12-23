import { createInitialState, ensureCityMap, type SimulationState } from '@/domain'
import { loadState } from '@/storage'

export interface BootOptions {
  /** Fallback when there is no saved state (used by tests and embeds). */
  initialState?: SimulationState
  /** Resolves after the browser had a chance to paint the loader. */
  waitForPaint?: () => Promise<void>
  /** Resolves when web fonts are ready. */
  waitForFonts?: () => Promise<void>
}

export interface BootResult {
  state: SimulationState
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

function loadSavedState(): SimulationState | null {
  try {
    return loadState()
  } catch {
    // Storage can be unavailable (privacy mode, disabled cookies). Let the app
    // start in memory: saving will surface a clear error if it also fails.
    return null
  }
}

/**
 * Resolves the state the simulator starts from: the saved one when present,
 * otherwise the fallback or a fresh simulation. Also completes the city map,
 * which is the expensive part of startup for legacy saves.
 */
export function resolveBootState(initialState?: SimulationState): SimulationState {
  return ensureCityMap(loadSavedState() ?? initialState ?? createInitialState())
}

/**
 * Startup work hidden behind the loading screen: give the loader a painted
 * frame, prepare the simulation state (storage parse + city generation) and
 * wait for fonts so the first interface render uses final metrics.
 */
export async function bootSimulator(options: BootOptions = {}): Promise<BootResult> {
  await (options.waitForPaint ?? nextPaint)()
  const state = resolveBootState(options.initialState)
  await (options.waitForFonts ?? fontsReady)()
  return { state }
}
