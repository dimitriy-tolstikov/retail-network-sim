import { migrateAutomationUnlockIds } from '@/domain/automationUnlockMigration'
import { normalizeAdaptationEconomy } from '@/domain/adaptationConfig'
import { ensureCityMap } from '@/domain/cityMap'
import { ensureAdaptationMarketPrices } from '@/domain/demand'
import type {
  AdaptationState,
  AutomationRule,
  BusinessStage,
  SimulationState,
  StockLot,
  StoreState,
} from '@/domain/types'
import { STORAGE_SCHEMA_VERSION } from './constants'

const STAGES: ReadonlySet<string> = new Set(['stall', 'shop', 'network'])
const SUPPORTED_SCHEMA_VERSIONS = new Set([2, 3, STORAGE_SCHEMA_VERSION])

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
    marketPriceCents: {},
    economy: normalizeAdaptationEconomy(undefined),
  }
}

function normalizeAdaptation(value: Record<string, unknown>): AdaptationState {
  const marketRaw = value.marketPriceCents
  const marketPriceCents =
    isRecord(marketRaw) && marketRaw !== null
      ? (marketRaw as AdaptationState['marketPriceCents'])
      : {}
  return {
    demandMultipliers: value.demandMultipliers as AdaptationState['demandMultipliers'],
    baselineDemand: value.baselineDemand as AdaptationState['baselineDemand'],
    marketPriceCents,
    economy: normalizeAdaptationEconomy(value.economy),
  }
}

function isAdaptation(value: unknown): value is AdaptationState {
  if (!isRecord(value)) return false
  if (!isRecord(value.demandMultipliers) || !isRecord(value.baselineDemand)) return false
  if (
    value.marketPriceCents !== undefined &&
    (typeof value.marketPriceCents !== 'object' || value.marketPriceCents === null)
  ) {
    return false
  }
  if (
    value.economy !== undefined &&
    (typeof value.economy !== 'object' || value.economy === null)
  ) {
    return false
  }
  return true
}

function isAutomationRules(value: unknown): value is AutomationRule[] {
  return Array.isArray(value)
}

function isStockLot(value: unknown): value is StockLot {
  if (!isRecord(value)) return false
  return (
    typeof value.productId === 'string' &&
    typeof value.quantity === 'number' &&
    Number.isFinite(value.quantity) &&
    (value.expiresOnDay === undefined ||
      (typeof value.expiresOnDay === 'number' && Number.isFinite(value.expiresOnDay)))
  )
}

function normalizeStockLots(raw: unknown): StockLot[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) {
    throw new Error('Invalid simulation state: store stock must be an array')
  }
  if (raw.length === 0) return []
  if (raw.every(isStockLot)) {
    return raw.map((lot) => ({
      productId: lot.productId,
      quantity: Math.max(0, Math.floor(lot.quantity)),
      ...(lot.expiresOnDay !== undefined ? { expiresOnDay: Math.floor(lot.expiresOnDay) } : {}),
    }))
  }
  // Legacy v3 `stock`: { productId, quantity } without batches
  const legacy: StockLot[] = []
  for (const item of raw) {
    if (
      !isRecord(item) ||
      typeof item.productId !== 'string' ||
      typeof item.quantity !== 'number'
    ) {
      throw new Error(
        'Invalid simulation state: store stock entries must include productId and quantity',
      )
    }
    if (item.quantity > 0) {
      legacy.push({ productId: item.productId, quantity: Math.floor(item.quantity) })
    }
  }
  return legacy
}

function normalizeStore(raw: unknown): StoreState {
  if (!isRecord(raw)) {
    throw new Error('Invalid simulation state: each store must be an object')
  }
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    throw new Error('Invalid simulation state: store id and name must be strings')
  }
  const stockLots = normalizeStockLots(raw.stockLots ?? raw.stock)
  const position =
    isRecord(raw.position) &&
    typeof raw.position.x === 'number' &&
    typeof raw.position.y === 'number'
      ? { x: Math.floor(raw.position.x), y: Math.floor(raw.position.y) }
      : undefined
  return {
    id: raw.id,
    name: raw.name,
    stockLots,
    ...(position ? { position } : {}),
  }
}

function resolveCompanyCashCents(value: Record<string, unknown>): number {
  if (typeof value.companyCashCents === 'number' && Number.isFinite(value.companyCashCents)) {
    return value.companyCashCents
  }

  if (!Array.isArray(value.stores)) {
    return 0
  }

  let legacySum = 0
  for (const raw of value.stores) {
    if (isRecord(raw) && typeof raw.cashCents === 'number' && Number.isFinite(raw.cashCents)) {
      legacySum += raw.cashCents
    }
  }

  if (legacySum > 0 || value.companyCashCents === undefined) {
    return legacySum > 0 ? legacySum : 0
  }

  throw new Error('Invalid simulation state: companyCashCents must be a number')
}

/**
 * Validates and normalizes a parsed value into SimulationState.
 * Migrates legacy per-store cash (v2) into companyCashCents.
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

  const stores = value.stores.map(normalizeStore)

  if (!Array.isArray(value.catalog)) {
    throw new Error('Invalid simulation state: catalog must be an array')
  }

  if (!Array.isArray(value.operations)) {
    throw new Error('Invalid simulation state: operations must be an array')
  }

  if (typeof value.ownerCashCents !== 'number' || !Number.isFinite(value.ownerCashCents)) {
    throw new Error('Invalid simulation state: ownerCashCents must be a number')
  }

  const companyCashCents = resolveCompanyCashCents(value)
  if (!Number.isFinite(companyCashCents)) {
    throw new Error('Invalid simulation state: companyCashCents must be a number')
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
    adaptation = normalizeAdaptation(value.adaptation as unknown as Record<string, unknown>)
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

  const rawUnlocks = Array.isArray(value.automationUnlocks)
    ? (value.automationUnlocks as string[])
    : []
  const automationUnlocks = migrateAutomationUnlockIds(rawUnlocks)

  const salesRolling =
    isRecord(value.salesRolling) && value.salesRolling !== null
      ? (value.salesRolling as SimulationState['salesRolling'])
      : {}

  const normalizedRules = automationRules.map((rule) => ({
    ...rule,
    scope: rule.scope ?? 'single',
    orderMode: rule.orderMode ?? 'fixed',
  }))

  const dailyRevenueHistory = Array.isArray(value.dailyRevenueHistory)
    ? (value.dailyRevenueHistory as SimulationState['dailyRevenueHistory'])
    : []

  const normalized: SimulationState = {
    stage: value.stage,
    day,
    companyCashCents,
    stores,
    catalog: value.catalog as SimulationState['catalog'],
    ownerCashCents: value.ownerCashCents,
    operations: value.operations as SimulationState['operations'],
    automationRules: normalizedRules,
    automationUnlocks,
    salesRolling,
    adaptation,
    pendingOrders: pendingOrders as SimulationState['pendingOrders'],
    cashRegisters,
    ...(isRecord(value.cityMap)
      ? { cityMap: value.cityMap as unknown as SimulationState['cityMap'] }
      : {}),
    dailyRevenueHistory,
  }
  return ensureCityMap(ensureAdaptationMarketPrices(normalized))
}

/**
 * Parses a stored envelope or raw state. Accepts schema v2 (per-store cash) and v3 (company cash).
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
    if (!SUPPORTED_SCHEMA_VERSIONS.has(value.version)) {
      throw new Error(
        `Unsupported storage schema version: ${value.version} (expected ${[...SUPPORTED_SCHEMA_VERSIONS].join(' or ')})`,
      )
    }
    return parseSimulationState(value.state)
  }

  return parseSimulationState(value)
}
