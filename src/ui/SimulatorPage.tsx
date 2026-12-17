import type { SimulationState } from '@/domain'
import { SimulatorShell } from './SimulatorShell'

export interface SimulatorPageProps {
  initialState?: SimulationState
}

/** @deprecated Prefer SimulatorShell; kept for existing imports/tests. */
export function SimulatorPage({ initialState }: SimulatorPageProps) {
  return <SimulatorShell initialState={initialState} />
}
