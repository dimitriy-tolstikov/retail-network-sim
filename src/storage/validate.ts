import type {
  AdaptationState,
  AutomationRule,
  BusinessStage,
  SimulationState,
} from '@/domain/types'
import { STORAGE_SCHEMA_VERSION } from './constants'

const STAGES: ReadonlySet<string> = new Set(['stall', 'shop', 'network'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isBusinessStage(value: unknown): value is BusinessStage {
  return typeof value === 'string' && STAGES.has(value)
}

function defaultAdaptation(): AdaptationState {
  return {
    demandMultipliers: {},
    baselineDemand: {},
  }
}

function isAdaptation(value: unknown): value is AdaptationState {
  if (!isRecord(value)) return false
  return isRecord(value.demandMultipliers) && isRecord(value.baselineDemand)
}

function isAutomationRules(value: unknown): value is AutomationRule[] {
  return Array.isArray(value)
}

/**
 * Validates and normalizes a parsed value into SimulationState.
 * Trivially migrates missing day / automationRules / adaptation.
 * Throws Error with a clear message when the shape is invalid.
 */
export function parseSimulationState(value: unknown): SimulationState {
  if (!isRecord(value)) {
    throw new Error('Invalid simulation state: expected an object')
  }

  if (!isBusinessStage(value.stage)) {
    throw new Error('Invalid simulation state: stage must be stall|shop|network')
  }

  if (!Array.isArray(value.stores)) {
    throw new Error('Invalid simulation state: stores must be an array')
  }

  if (!Array.isArray(value.catalog)) {
    throw new Error('Invalid simulation state: catalog must be an array')
  }

  if (!Array.isArray(value.operations)) {
    throw new Error('Invalid simulation state: operations must be an array')
  }

  if (typeof value.ownerCashCents !== 'number' || !Number.isFinite(value.ownerCashCents)) {
    throw new Error('Invalid simulation state: ownerCashCents must be a number')
  }

  const day =
    typeof value.day === 'number' && Number.isFinite(value.day) && value.day >= 1 ? value.day : 1

  const automationRules = isAutomationRules(value.automationRules)
    ? value.automationRules
    : value.automationRules === undefined
      ? []
      : null

  if (automationRules === null) {
    throw new Error('Invalid simulation state: automationRules must be an array')
  }

  let adaptation: AdaptationState
  if (value.adaptation === undefined) {
    adaptation = defaultAdaptation()
  } else if (isAdaptation(value.adaptation)) {
    adaptation = value.adaptation
  } else {
    throw new Error('Invalid simulation state: adaptation shape is invalid')
  }

  const pendingOrders = Array.isArray(value.pendingOrders) ? value.pendingOrders : []
  const cashRegisters =
    typeof value.cashRegisters === 'number' &&
    Number.isFinite(value.cashRegisters) &&
    value.cashRegisters >= 1
      ? Math.floor(value.cashRegisters)
      : 1

  return {
    stage: value.stage,
    day,
    stores: value.stores as SimulationState['stores'],
    catalog: value.catalog as SimulationState['catalog'],
    ownerCashCents: value.ownerCashCents,
    operations: value.operations as SimulationState['operations'],
    automationRules,
    adaptation,
    pendingOrders: pendingOrders as SimulationState['pendingOrders'],
    cashRegisters,
  }
}

/**
 * Parses a stored envelope or raw state. Rejects unsupported schema versions
 * unless the payload can be treated as raw state (no version field).
 */
export function parseStoredPayload(value: unknown): SimulationState {
  if (!isRecord(value)) {
    throw new Error('Invalid stored payload: expected an object')
  }

  const hasEnvelopeFields =
    'version' in value || 'savedAt' in value || ('state' in value && isRecord(value.state))

  if (hasEnvelopeFields && 'state' in value) {
    if (typeof value.version !== 'number') {
      throw new Error('Invalid stored envelope: version must be a number')
    }
    if (value.version !== STORAGE_SCHEMA_VERSION) {
      // Only trivial migrations are supported; other versions are rejected.
      throw new Error(
        `Unsupported storage schema version: ${value.version} (expected ${STORAGE_SCHEMA_VERSION})`,
      )
    }
    return parseSimulationState(value.state)
  }

  return parseSimulationState(value)
}
