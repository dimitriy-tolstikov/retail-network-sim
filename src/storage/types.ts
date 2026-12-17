import type { SimulationState } from '@/domain/types'

/** Persisted wrapper around simulation state. */
export interface StoredStateEnvelope {
  version: number
  savedAt: string
  state: SimulationState
}
