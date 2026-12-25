import { migrateAutomationUnlockIds } from '@/domain/automationUnlockMigration'
import { normalizeAdaptationEconomy } from '@/domain/adaptationConfig'
import { ensureCityMap } from '@/domain/cityMap'
import { ensureAdaptationMarketPrices } from '@/domain/demand'
import type {
  AdaptationState,
  AutomationAbcParams,
  AutomationOrderMode,
  AutomationRule,
  AutomationRuleScope,
  AutomationUnlockId,
  BusinessStage,
  CashLedger,
  CashLedgerAccount,
  CityCellKind,
  CityDistrict,
  CityDistrictZone,
  CityLayoutVariant,
  CityMapState,
  CompetitorStore,
  DailyRevenueSnapshot,
  MapPosition,
  Operation,
  OperationType,
  PendingOrder,
  Product,
  SimulationState,
  StockLot,
  StoreState,
} from '@/domain/types'
import { STORAGE_SCHEMA_VERSION } from './constants'

const STAGES: ReadonlySet<string> = new Set(['stall', 'shop', 'network'])
const SUPPORTED_SCHEMA_VERSIONS = new Set([2, 3, 4, STORAGE_SCHEMA_VERSION])
const OPERATION_TYPES: ReadonlySet<string> = new Set<OperationType>([
  'order',
  'supply',
  'sale',
  'withdraw',
  'automation',
  'automation_unlock',
  'rent',
  'storage',
  'writeoff',
  'upgrade',
  'register',
  'store_open',
  'credit',
  'debt_repay',
  'asset_sale',
])
const CITY_CELL_KINDS: ReadonlySet<string> = new Set<CityCellKind>([
  'void',
  'street',
  'park',
  'residential_low',
  'residential_mid',
  'residential_high',
  'commercial',
])
const CITY_LAYOUT_VARIANTS: ReadonlySet<string> = new Set<CityLayoutVariant>([
  'classic',
  'harbor',
  'ring',
  'plateau',
])
const CITY_DISTRICT_ZONES: ReadonlySet<string> = new Set<CityDistrictZone>([
  'center',
  'mid',
  'outskirts',
])
const AUTOMATION_SCOPES: ReadonlySet<string> = new Set<AutomationRuleScope>([
  'single',
  'stallCatalog',
  'fullCatalog',
  'abc',
])
const AUTOMATION_ORDER_MODES: ReadonlySet<string> = new Set<AutomationOrderMode>([
  'fixed',
  'fillTo',
  'daysCover',
  'demandFactor',
  'statsAvg',
])

function fail(message: string): never {
  throw new Error(`Invalid simulation state: ${message}`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isBusinessStage(value: unknown): value is BusinessStage {
  return typeof value === 'string' && STAGES.has(value)
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    fail(`${path} must be a non-empty string`)
  }
  return value
}

function optionalString(value: unknown, path: string): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string') fail(`${path} must be a string`)
  return value
}

function requireBoolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') fail(`${path} must be a boolean`)
  return value
}

function requireFiniteNumber(value: unknown, path: string): number {
  if (!isFiniteNumber(value)) fail(`${path} must be a finite number`)
  return value
}

function requireNonNegativeNumber(value: unknown, path: string): number {
  const number = requireFiniteNumber(value, path)
  if (number < 0) fail(`${path} must be non-negative`)
  return number
}

function requirePositiveNumber(value: unknown, path: string): number {
  const number = requireFiniteNumber(value, path)
  if (number <= 0) fail(`${path} must be positive`)
  return number
}

function optionalNonNegativeNumber(value: unknown, path: string): number | undefined {
  if (value === undefined) return undefined
  return requireNonNegativeNumber(value, path)
}

function requireInteger(value: unknown, path: string, min?: number): number {
  const number = requireFiniteNumber(value, path)
  if (!Number.isInteger(number)) fail(`${path} must be an integer`)
  if (min !== undefined && number < min) fail(`${path} must be >= ${min}`)
  return number
}

function requireEnumValue(value: unknown, allowed: ReadonlySet<string>, path: string): string {
  if (typeof value !== 'string' || !allowed.has(value)) {
    fail(`${path} must be one of: ${[...allowed].join(', ')}`)
  }
  return value
}

function normalizeStringArray(raw: unknown, path: string): string[] {
  if (!Array.isArray(raw)) fail(`${path} must be an array of strings`)
  return raw.map((entry, index) => requireString(entry, `${path}[${index}]`))
}

interface NumberMapOptions {
  min?: number
  positive?: boolean
}

function normalizeNumberMap(
  raw: unknown,
  path: string,
  options: NumberMapOptions = {},
): Record<string, number> {
  if (raw === undefined) return {}
  if (!isRecord(raw)) fail(`${path} must be an object of numbers`)
  const result: Record<string, number> = {}
  for (const [key, entry] of Object.entries(raw)) {
    const value = requireFiniteNumber(entry, `${path}.${key}`)
    if (options.positive && value <= 0) {
      fail(`${path}.${key} must be positive`)
    }
    if (!options.positive && options.min !== undefined && value < options.min) {
      fail(`${path}.${key} must be >= ${options.min}`)
    }
    result[key] = value
  }
  return result
}

function normalizeGridPosition(raw: unknown, path: string): MapPosition {
  if (!isRecord(raw)) fail(`${path} must be an object with x and y`)
  const x = requireFiniteNumber(raw.x, `${path}.x`)
  const y = requireFiniteNumber(raw.y, `${path}.y`)
  if (x < 0 || y < 0) fail(`${path} coordinates must be non-negative`)
  return { x: Math.floor(x), y: Math.floor(y) }
}

function normalizeCatalog(raw: unknown): Product[] {
  if (!Array.isArray(raw)) fail('catalog must be an array')
  return raw.map((item, index) => {
    const path = `catalog[${index}]`
    if (!isRecord(item)) fail(`${path} must be an object`)
    const product: Product = {
      id: requireString(item.id, `${path}.id`),
      name: requireString(item.name, `${path}.name`),
      costCents: requirePositiveNumber(item.costCents, `${path}.costCents`),
      priceCents: requirePositiveNumber(item.priceCents, `${path}.priceCents`),
    }
    if (item.shelfLifeDays !== undefined) {
      const shelfLifeDays = requirePositiveNumber(item.shelfLifeDays, `${path}.shelfLifeDays`)
      product.shelfLifeDays = Math.max(1, Math.floor(shelfLifeDays))
    }
    return product
  })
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
    fail('store stock must be an array')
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
    if (!isRecord(item) || typeof item.productId !== 'string') {
      fail('store stock entries must include productId and quantity')
    }
    const quantity = requireFiniteNumber(item.quantity, 'store stock quantity')
    if (quantity > 0) {
      legacy.push({ productId: item.productId, quantity: Math.floor(quantity) })
    }
  }
  return legacy
}

function normalizeStore(raw: unknown): StoreState {
  if (!isRecord(raw)) fail('each store must be an object')
  const id = requireString(raw.id, 'store.id')
  const name = requireString(raw.name, 'store.name')
  const stockLots = normalizeStockLots(raw.stockLots ?? raw.stock)
  const position =
    raw.position === undefined
      ? undefined
      : normalizeGridPosition(raw.position, `store ${id}.position`)
  return {
    id,
    name,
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

function normalizeLedgerAccount(raw: unknown, account: 'company' | 'owner'): CashLedgerAccount {
  if (!isRecord(raw)) {
    throw new Error(`Invalid simulation state: cashLedger.${account} must be an object`)
  }
  const { openingCents, archivedEffectCents, manualAdjustmentCents } = raw
  if (typeof openingCents !== 'number' || !Number.isFinite(openingCents)) {
    throw new Error(
      `Invalid simulation state: cashLedger.${account}.openingCents must be a finite number`,
    )
  }
  if (typeof archivedEffectCents !== 'number' || !Number.isFinite(archivedEffectCents)) {
    throw new Error(
      `Invalid simulation state: cashLedger.${account}.archivedEffectCents must be a finite number`,
    )
  }
  if (
    manualAdjustmentCents !== undefined &&
    (typeof manualAdjustmentCents !== 'number' || !Number.isFinite(manualAdjustmentCents))
  ) {
    throw new Error(
      `Invalid simulation state: cashLedger.${account}.manualAdjustmentCents must be a finite number`,
    )
  }

  return {
    openingCents,
    archivedEffectCents,
    ...(typeof manualAdjustmentCents === 'number' ? { manualAdjustmentCents } : {}),
  }
}

/** Normalizes the optional cash anchor; legacy saves simply have none. */
function normalizeCashLedger(raw: unknown): CashLedger | undefined {
  if (raw === undefined) return undefined
  if (!isRecord(raw)) {
    throw new Error('Invalid simulation state: cashLedger must be an object')
  }
  return {
    company: normalizeLedgerAccount(raw.company, 'company'),
    owner: normalizeLedgerAccount(raw.owner, 'owner'),
  }
}

function operationBase(item: Record<string, unknown>, path: string) {
  return {
    id: requireString(item.id, `${path}.id`),
    storeId: requireString(item.storeId, `${path}.storeId`),
    createdAt: requireString(item.createdAt, `${path}.createdAt`),
  }
}

function normalizeOperation(item: unknown, index: number): Operation {
  const path = `operations[${index}]`
  if (!isRecord(item)) fail(`${path} must be an object`)
  if (typeof item.type !== 'string' || !OPERATION_TYPES.has(item.type)) {
    fail(
      `${path}.type must be one of: ${[...OPERATION_TYPES].join(', ')} (got ${JSON.stringify(item.type)})`,
    )
  }

  const base = operationBase(item, path)

  switch (item.type as OperationType) {
    case 'order':
      return {
        ...base,
        type: 'order',
        productId: requireString(item.productId, `${path}.productId`),
        quantity: requirePositiveNumber(item.quantity, `${path}.quantity`),
        unitCostCents: requireNonNegativeNumber(item.unitCostCents, `${path}.unitCostCents`),
        totalCostCents: requireNonNegativeNumber(item.totalCostCents, `${path}.totalCostCents`),
        dutyCents: optionalNonNegativeNumber(item.dutyCents, `${path}.dutyCents`) ?? 0,
        pendingOrderId: requireString(item.pendingOrderId, `${path}.pendingOrderId`),
      }
    case 'supply': {
      const pendingOrderId = optionalString(item.pendingOrderId, `${path}.pendingOrderId`)
      return {
        ...base,
        type: 'supply',
        productId: requireString(item.productId, `${path}.productId`),
        quantity: requirePositiveNumber(item.quantity, `${path}.quantity`),
        unitCostCents: requireNonNegativeNumber(item.unitCostCents, `${path}.unitCostCents`),
        totalCostCents: requireNonNegativeNumber(item.totalCostCents, `${path}.totalCostCents`),
        ...(pendingOrderId !== undefined ? { pendingOrderId } : {}),
      }
    }
    case 'sale': {
      const quantity = requirePositiveNumber(item.quantity, `${path}.quantity`)
      const unitPriceCents = requireNonNegativeNumber(item.unitPriceCents, `${path}.unitPriceCents`)
      const totalRevenueCents = requireNonNegativeNumber(
        item.totalRevenueCents,
        `${path}.totalRevenueCents`,
      )
      const taxCents =
        optionalNonNegativeNumber(item.taxCents, `${path}.taxCents`) ??
        unitPriceCents * quantity - totalRevenueCents
      return {
        ...base,
        type: 'sale',
        productId: requireString(item.productId, `${path}.productId`),
        quantity,
        unitPriceCents,
        totalRevenueCents,
        taxCents,
      }
    }
    case 'withdraw':
      return {
        ...base,
        type: 'withdraw',
        amountCents: requireNonNegativeNumber(item.amountCents, `${path}.amountCents`),
      }
    case 'automation': {
      const relatedOperationId = optionalString(
        item.relatedOperationId,
        `${path}.relatedOperationId`,
      )
      return {
        ...base,
        type: 'automation',
        ruleId: requireString(item.ruleId, `${path}.ruleId`),
        description: requireString(item.description, `${path}.description`),
        ...(relatedOperationId !== undefined ? { relatedOperationId } : {}),
      }
    }
    case 'automation_unlock':
      return {
        ...base,
        type: 'automation_unlock',
        unlockId: requireString(item.unlockId, `${path}.unlockId`) as AutomationUnlockId,
        amountCents: requireNonNegativeNumber(item.amountCents, `${path}.amountCents`),
        description: requireString(item.description, `${path}.description`),
      }
    case 'rent': {
      const unpaidCents = optionalNonNegativeNumber(item.unpaidCents, `${path}.unpaidCents`)
      return {
        ...base,
        type: 'rent',
        amountCents: requireNonNegativeNumber(item.amountCents, `${path}.amountCents`),
        ...(unpaidCents !== undefined ? { unpaidCents } : {}),
        description: requireString(item.description, `${path}.description`),
      }
    }
    case 'storage': {
      const unpaidCents = optionalNonNegativeNumber(item.unpaidCents, `${path}.unpaidCents`)
      return {
        ...base,
        type: 'storage',
        amountCents: requireNonNegativeNumber(item.amountCents, `${path}.amountCents`),
        ...(unpaidCents !== undefined ? { unpaidCents } : {}),
        description: requireString(item.description, `${path}.description`),
        overCapacity: requireBoolean(item.overCapacity, `${path}.overCapacity`),
        stockUnits: requireNonNegativeNumber(item.stockUnits, `${path}.stockUnits`),
        capacityUnits: requireNonNegativeNumber(item.capacityUnits, `${path}.capacityUnits`),
      }
    }
    case 'credit':
    case 'debt_repay':
      return {
        ...base,
        type: item.type === 'credit' ? ('credit' as const) : ('debt_repay' as const),
        amountCents: requireNonNegativeNumber(item.amountCents, `${path}.amountCents`),
        description: requireString(item.description, `${path}.description`),
      }
    case 'asset_sale': {
      const assetKind = requireEnumValue(
        item.assetKind,
        new Set(['register', 'unlock', 'store', 'stage']),
        `${path}.assetKind`,
      ) as 'register' | 'unlock' | 'store' | 'stage'
      const cashReceivedCents = optionalNonNegativeNumber(
        item.cashReceivedCents,
        `${path}.cashReceivedCents`,
      )
      const appliedToDebtCents = optionalNonNegativeNumber(
        item.appliedToDebtCents,
        `${path}.appliedToDebtCents`,
      )
      return {
        ...base,
        type: 'asset_sale',
        amountCents: requireNonNegativeNumber(item.amountCents, `${path}.amountCents`),
        assetKind,
        ...(cashReceivedCents !== undefined ? { cashReceivedCents } : {}),
        ...(appliedToDebtCents !== undefined ? { appliedToDebtCents } : {}),
        description: requireString(item.description, `${path}.description`),
      }
    }
    case 'writeoff':
      return {
        ...base,
        type: 'writeoff',
        productId: requireString(item.productId, `${path}.productId`),
        quantity: requirePositiveNumber(item.quantity, `${path}.quantity`),
        description: requireString(item.description, `${path}.description`),
      }
    case 'upgrade': {
      if (!isBusinessStage(item.fromStage)) {
        fail(`${path}.fromStage must be stall|shop|network`)
      }
      if (!isBusinessStage(item.toStage)) {
        fail(`${path}.toStage must be stall|shop|network`)
      }
      return {
        ...base,
        type: 'upgrade',
        amountCents: requireNonNegativeNumber(item.amountCents, `${path}.amountCents`),
        fromStage: item.fromStage,
        toStage: item.toStage,
        description: requireString(item.description, `${path}.description`),
      }
    }
    case 'register':
      return {
        ...base,
        type: 'register',
        amountCents: requireNonNegativeNumber(item.amountCents, `${path}.amountCents`),
        description: requireString(item.description, `${path}.description`),
      }
    case 'store_open': {
      const acquiredCompetitorId = optionalString(
        item.acquiredCompetitorId,
        `${path}.acquiredCompetitorId`,
      )
      return {
        ...base,
        type: 'store_open',
        amountCents: requireNonNegativeNumber(item.amountCents, `${path}.amountCents`),
        description: requireString(item.description, `${path}.description`),
        position: normalizeGridPosition(item.position, `${path}.position`),
        ...(acquiredCompetitorId !== undefined ? { acquiredCompetitorId } : {}),
      }
    }
  }

  fail(`${path}.type is not supported`)
}

function normalizeOperations(raw: unknown): Operation[] {
  if (!Array.isArray(raw)) fail('operations must be an array')
  return raw.map(normalizeOperation)
}

function normalizePendingOrders(raw: unknown): PendingOrder[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) fail('pendingOrders must be an array')
  return raw.map((item, index) => {
    const path = `pendingOrders[${index}]`
    if (!isRecord(item)) fail(`${path} must be an object`)
    return {
      id: requireString(item.id, `${path}.id`),
      storeId: requireString(item.storeId, `${path}.storeId`),
      productId: requireString(item.productId, `${path}.productId`),
      quantity: requireInteger(item.quantity, `${path}.quantity`, 1),
      unitCostCents: requireNonNegativeNumber(item.unitCostCents, `${path}.unitCostCents`),
      totalCostCents: requireNonNegativeNumber(item.totalCostCents, `${path}.totalCostCents`),
      placedOnDay: requireInteger(item.placedOnDay, `${path}.placedOnDay`, 0),
      arriveOnDay: requireInteger(item.arriveOnDay, `${path}.arriveOnDay`, 0),
    }
  })
}

function defaultAdaptation(): AdaptationState {
  return {
    demandMultipliers: {},
    baselineDemand: {},
    marketPriceCents: {},
    economy: normalizeAdaptationEconomy(undefined),
  }
}

function normalizeAdaptation(raw: unknown): AdaptationState {
  if (!isRecord(raw)) fail('adaptation must be an object')
  return {
    demandMultipliers: normalizeNumberMap(raw.demandMultipliers, 'adaptation.demandMultipliers', {
      positive: true,
    }),
    baselineDemand: normalizeNumberMap(raw.baselineDemand, 'adaptation.baselineDemand', { min: 0 }),
    marketPriceCents: normalizeNumberMap(raw.marketPriceCents, 'adaptation.marketPriceCents', {
      min: 0,
    }),
    economy: normalizeAdaptationEconomy(raw.economy),
  }
}

function normalizeSalesRolling(raw: unknown): SimulationState['salesRolling'] {
  if (raw === undefined) return {}
  if (!isRecord(raw)) fail('salesRolling must be an object mapping product ids to arrays')
  const result: SimulationState['salesRolling'] = {}
  for (const [productId, history] of Object.entries(raw)) {
    const path = `salesRolling.${productId}`
    if (!Array.isArray(history)) fail(`${path} must be an array`)
    result[productId] = history.map((entry, index) =>
      requireNonNegativeNumber(entry, `${path}[${index}]`),
    )
  }
  return result
}

function normalizeDailyRevenueHistory(raw: unknown): DailyRevenueSnapshot[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) fail('dailyRevenueHistory must be an array')
  return raw.map((item, index) => {
    const path = `dailyRevenueHistory[${index}]`
    if (!isRecord(item)) fail(`${path} must be an object`)
    return {
      day: requireInteger(item.day, `${path}.day`, 0),
      revenueCents: requireNonNegativeNumber(item.revenueCents, `${path}.revenueCents`),
      unitsSold: requireNonNegativeNumber(item.unitsSold, `${path}.unitsSold`),
    }
  })
}

function normalizeAbcParams(raw: unknown, path: string): AutomationAbcParams {
  if (!isRecord(raw)) fail(`${path} must be an object`)
  return {
    topA: requireNonNegativeNumber(raw.topA, `${path}.topA`),
    aCoverDays: requireNonNegativeNumber(raw.aCoverDays, `${path}.aCoverDays`),
    bCoverDays: requireNonNegativeNumber(raw.bCoverDays, `${path}.bCoverDays`),
    cCoverDays: requireNonNegativeNumber(raw.cCoverDays, `${path}.cCoverDays`),
  }
}

function normalizeAutomationRule(raw: unknown, index: number): AutomationRule {
  const path = `automationRules[${index}]`
  if (!isRecord(raw)) fail(`${path} must be an object`)

  const rule: AutomationRule = {
    id: requireString(raw.id, `${path}.id`),
    productId: requireString(raw.productId, `${path}.productId`),
    minStock: requireNonNegativeNumber(raw.minStock, `${path}.minStock`),
    orderQty: requireNonNegativeNumber(raw.orderQty, `${path}.orderQty`),
    enabled: requireBoolean(raw.enabled, `${path}.enabled`),
    scope:
      raw.scope === undefined
        ? 'single'
        : (requireEnumValue(raw.scope, AUTOMATION_SCOPES, `${path}.scope`) as AutomationRuleScope),
    orderMode:
      raw.orderMode === undefined
        ? 'fixed'
        : (requireEnumValue(
            raw.orderMode,
            AUTOMATION_ORDER_MODES,
            `${path}.orderMode`,
          ) as AutomationOrderMode),
  }

  if (raw.excludeProductIds !== undefined) {
    rule.excludeProductIds = normalizeStringArray(
      raw.excludeProductIds,
      `${path}.excludeProductIds`,
    )
  }

  const targetStock = optionalNonNegativeNumber(raw.targetStock, `${path}.targetStock`)
  if (targetStock !== undefined) rule.targetStock = targetStock
  const coverDays = optionalNonNegativeNumber(raw.coverDays, `${path}.coverDays`)
  if (coverDays !== undefined) rule.coverDays = coverDays
  const demandFactor = optionalNonNegativeNumber(raw.demandFactor, `${path}.demandFactor`)
  if (demandFactor !== undefined) rule.demandFactor = demandFactor
  const dailyBudgetCents = optionalNonNegativeNumber(
    raw.dailyBudgetCents,
    `${path}.dailyBudgetCents`,
  )
  if (dailyBudgetCents !== undefined) rule.dailyBudgetCents = dailyBudgetCents
  const adaptBoostExtraDays = optionalNonNegativeNumber(
    raw.adaptBoostExtraDays,
    `${path}.adaptBoostExtraDays`,
  )
  if (adaptBoostExtraDays !== undefined) rule.adaptBoostExtraDays = adaptBoostExtraDays

  if (raw.considerPending !== undefined) {
    rule.considerPending = requireBoolean(raw.considerPending, `${path}.considerPending`)
  }
  if (raw.abc !== undefined) {
    rule.abc = normalizeAbcParams(raw.abc, `${path}.abc`)
  }

  return rule
}

function normalizeAutomationRules(raw: unknown): AutomationRule[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) fail('automationRules must be an array')
  return raw.map(normalizeAutomationRule)
}

function normalizeAutomationBudget(raw: unknown): SimulationState['automationBudget'] {
  if (raw === undefined) return undefined
  const path = 'automationBudget'
  if (!isRecord(raw)) fail(`${path} must be an object`)
  return {
    day: requireInteger(raw.day, `${path}.day`, 0),
    spentByStoreCents: normalizeNumberMap(raw.spentByStoreCents, `${path}.spentByStoreCents`, {
      min: 0,
    }),
  }
}

function normalizeDistrict(raw: unknown, path: string): CityDistrict {
  if (!isRecord(raw)) fail(`${path} must be an object`)
  return {
    position: normalizeGridPosition(raw.position, `${path}.position`),
    zone: requireEnumValue(raw.zone, CITY_DISTRICT_ZONES, `${path}.zone`) as CityDistrictZone,
  }
}

function normalizeCompetitor(raw: unknown, path: string): CompetitorStore {
  if (!isRecord(raw)) fail(`${path} must be an object`)
  return {
    id: requireString(raw.id, `${path}.id`),
    name: requireString(raw.name, `${path}.name`),
    brand: requireString(raw.brand, `${path}.brand`),
    position: normalizeGridPosition(raw.position, `${path}.position`),
    priceCents: normalizeNumberMap(raw.priceCents, `${path}.priceCents`, { min: 0 }),
    estimatedDailyRevenueCents: requireNonNegativeNumber(
      raw.estimatedDailyRevenueCents,
      `${path}.estimatedDailyRevenueCents`,
    ),
  }
}

function normalizeCityMap(raw: unknown): CityMapState {
  if (!isRecord(raw)) fail('cityMap must be an object')
  const width = requireInteger(raw.width, 'cityMap.width', 1)
  const height = requireInteger(raw.height, 'cityMap.height', 1)

  if (raw.competitors !== undefined && !Array.isArray(raw.competitors)) {
    fail('cityMap.competitors must be an array')
  }
  const competitors = (raw.competitors ?? []).map((item, index) =>
    normalizeCompetitor(item, `cityMap.competitors[${index}]`),
  )

  const cityMap: CityMapState = { width, height, competitors }

  if (raw.cells !== undefined) {
    if (!Array.isArray(raw.cells)) fail('cityMap.cells must be an array')
    if (raw.cells.length !== width * height) {
      fail(
        `cityMap.cells must contain width × height = ${width * height} entries (got ${raw.cells.length})`,
      )
    }
    cityMap.cells = raw.cells.map((cell, index) => {
      if (typeof cell !== 'string' || !CITY_CELL_KINDS.has(cell)) {
        fail(`cityMap.cells[${index}] must be one of: ${[...CITY_CELL_KINDS].join(', ')}`)
      }
      return cell as CityCellKind
    })
  }

  if (raw.districts !== undefined) {
    if (!Array.isArray(raw.districts)) fail('cityMap.districts must be an array')
    cityMap.districts = raw.districts.map((district, index) =>
      normalizeDistrict(district, `cityMap.districts[${index}]`),
    )
  }

  if (raw.layoutVariant !== undefined) {
    cityMap.layoutVariant = requireEnumValue(
      raw.layoutVariant,
      CITY_LAYOUT_VARIANTS,
      'cityMap.layoutVariant',
    ) as CityLayoutVariant
  }

  if (raw.mapCreated !== undefined) {
    cityMap.mapCreated = requireBoolean(raw.mapCreated, 'cityMap.mapCreated')
  }

  return cityMap
}

function normalizePurchasedPlacement(raw: unknown): SimulationState['purchasedPlacement'] {
  if (raw === undefined || raw === null) return null
  const path = 'purchasedPlacement'
  if (!isRecord(raw)) fail(`${path} must be an object`)
  const mode = requireEnumValue(raw.mode, new Set(['greenfield', 'acquire']), `${path}.mode`)
  const competitorId = optionalString(raw.competitorId, `${path}.competitorId`)
  if (!isBusinessStage(raw.forStage)) fail(`${path}.forStage must be stall|shop|network`)
  return {
    position: normalizeGridPosition(raw.position, `${path}.position`),
    mode: mode as 'greenfield' | 'acquire',
    ...(competitorId !== undefined ? { competitorId } : {}),
    costCents: requireNonNegativeNumber(raw.costCents, `${path}.costCents`),
    purchasedOnDay: requireInteger(raw.purchasedOnDay, `${path}.purchasedOnDay`, 0),
    forStage: raw.forStage,
  }
}

/**
 * Validates and normalizes a parsed value into SimulationState.
 * Migrates legacy per-store cash (v2) into companyCashCents.
 * Throws Error with a clear message when the shape is invalid.
 */
export function parseSimulationState(value: unknown): SimulationState {
  if (!isRecord(value)) {
    fail('expected an object')
  }

  if (!isBusinessStage(value.stage)) {
    fail('stage must be stall|shop|network')
  }

  if (!Array.isArray(value.stores)) {
    fail('stores must be an array')
  }

  const stores = value.stores.map(normalizeStore)
  const catalog = normalizeCatalog(value.catalog)
  const operations = normalizeOperations(value.operations)

  if (typeof value.ownerCashCents !== 'number' || !Number.isFinite(value.ownerCashCents)) {
    fail('ownerCashCents must be a number')
  }

  const companyCashCents = resolveCompanyCashCents(value)
  if (!Number.isFinite(companyCashCents)) {
    fail('companyCashCents must be a number')
  }

  const day =
    typeof value.day === 'number' && Number.isFinite(value.day) && value.day >= 1 ? value.day : 1

  const automationRules = normalizeAutomationRules(value.automationRules)

  const adaptation =
    value.adaptation === undefined ? defaultAdaptation() : normalizeAdaptation(value.adaptation)

  const pendingOrders = normalizePendingOrders(value.pendingOrders)

  const cashRegisters =
    typeof value.cashRegisters === 'number' &&
    Number.isFinite(value.cashRegisters) &&
    value.cashRegisters >= 1
      ? Math.floor(value.cashRegisters)
      : 1

  const rawUnlocks = Array.isArray(value.automationUnlocks)
    ? value.automationUnlocks.filter((id): id is string => typeof id === 'string')
    : []
  const automationUnlocks = migrateAutomationUnlockIds(rawUnlocks)

  const salesRolling = normalizeSalesRolling(value.salesRolling)
  const dailyRevenueHistory = normalizeDailyRevenueHistory(value.dailyRevenueHistory)
  const cashLedger = normalizeCashLedger(value.cashLedger)
  const automationBudget = normalizeAutomationBudget(value.automationBudget)
  const cityMap = value.cityMap === undefined ? undefined : normalizeCityMap(value.cityMap)

  const normalized: SimulationState = {
    stage: value.stage,
    day,
    companyCashCents,
    stores,
    catalog,
    ownerCashCents: value.ownerCashCents,
    operations,
    automationRules,
    automationUnlocks,
    salesRolling,
    adaptation,
    pendingOrders,
    cashRegisters,
    ...(cityMap ? { cityMap } : {}),
    ...(cashLedger ? { cashLedger } : {}),
    ...(automationBudget ? { automationBudget } : {}),
    dailyRevenueHistory,
    debtCents:
      value.debtCents === undefined ? 0 : requireNonNegativeNumber(value.debtCents, 'debtCents'),
    debtOverdueDays:
      value.debtOverdueDays === undefined
        ? 0
        : requireInteger(value.debtOverdueDays, 'debtOverdueDays', 0),
    purchasedPlacement: normalizePurchasedPlacement(value.purchasedPlacement),
  }
  return ensureCityMap(ensureAdaptationMarketPrices(normalized))
}

/**
 * Parses a stored envelope or raw state. Accepts schema v2 (per-store cash),
 * v3 (company cash), v4 (city map/history) and v5 (cash ledger, tax/duty).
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
