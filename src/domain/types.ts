import type { AutomationUnlockId } from './automationUnlockCatalog'

export type { AutomationUnlockId } from './automationUnlockCatalog'

export type MoneyCents = number

export type ProductId = string
export type StoreId = string

export type BusinessStage = 'stall' | 'shop' | 'network'

export interface Product {
  id: ProductId
  name: string
  /** Purchase cost per unit, in cents */
  costCents: MoneyCents
  /** Selling price per unit, in cents */
  priceCents: MoneyCents
  /**
   * Perishable: units expire on this simulation day (inclusive last sellable day is expiresOnDay - 1).
   * Omitted or undefined = does not spoil.
   */
  shelfLifeDays?: number
}

/** One stock batch on a store warehouse (FIFO for sales and expiry). */
export interface StockLot {
  productId: ProductId
  quantity: number
  /** First simulation day when the lot is written off (set when shelfLifeDays > 0). */
  expiresOnDay?: number
}

/** Grid cell on the city map (0-based). */
export interface MapPosition {
  x: number
  y: number
}

export interface CompetitorStore {
  id: string
  name: string
  brand: string
  position: MapPosition
  /** Shelf prices per SKU in the city catchment. */
  priceCents: Record<ProductId, MoneyCents>
  /** Estimated gross daily revenue at current prices (cents/day). */
  estimatedDailyRevenueCents: number
}

export type CityCellKind =
  | 'void'
  | 'street'
  | 'park'
  | 'residential_low'
  | 'residential_mid'
  | 'residential_high'
  | 'commercial'

/** Procedural city terrain preset (stored on new saves). */
export type CityLayoutVariant = 'classic' | 'harbor' | 'ring' | 'plateau'

/** District density band used for zoning and map labels. */
export type CityDistrictZone = 'center' | 'mid' | 'outskirts'

export interface CityDistrict {
  /** District center on the city map (label anchor). */
  position: MapPosition
  zone: CityDistrictZone
}

export interface CityMapState {
  width: number
  height: number
  competitors: CompetitorStore[]
  /** Row-major terrain and zoning; length = width × height */
  cells?: CityCellKind[]
  /** District centers and density bands; omitted on legacy saves. */
  districts?: CityDistrict[]
  /** Generator preset when cells were built; omitted on legacy saves. */
  layoutVariant?: CityLayoutVariant
  /** True once the map was generated; keeps zero-competitor maps from regeneration. */
  mapCreated?: boolean
}

export interface StoreState {
  id: StoreId
  name: string
  stockLots: StockLot[]
  /** Set when the shop has a fixed address on the city map (shop stage+). */
  position?: MapPosition
}

/**
 * A placement paid for in advance (step 1 of a stage upgrade): the plot is
 * owned, but the stage fee is not paid yet and no store sits there.
 */
export interface PurchasedPlacement {
  position: MapPosition
  mode: 'greenfield' | 'acquire'
  competitorId?: string
  /** Price actually paid for the plot, cents. */
  costCents: MoneyCents
  purchasedOnDay: number
  /** Stage this plot unlocks once the stage fee is paid. */
  forStage: BusinessStage
}

export type AutomationRuleScope = 'single' | 'stallCatalog' | 'fullCatalog' | 'abc'

export type AutomationOrderMode = 'fixed' | 'fillTo' | 'daysCover' | 'demandFactor' | 'statsAvg'

export interface AutomationAbcParams {
  topA: number
  aCoverDays: number
  bCoverDays: number
  cCoverDays: number
}

export interface AutomationRule {
  id: string
  productId: ProductId
  /** Threshold: if stock < minStock → order */
  minStock: number
  orderQty: number
  enabled: boolean
  scope?: AutomationRuleScope
  excludeProductIds?: ProductId[]
  targetStock?: number
  coverDays?: number
  demandFactor?: number
  orderMode?: AutomationOrderMode
  considerPending?: boolean
  abc?: AutomationAbcParams
  /**
   * Per-store cap on automation spend per simulation day. With several
   * enabled rules the tightest (minimum) cap applies; spending is tracked in
   * `SimulationState.automationBudget`.
   */
  dailyBudgetCents?: number
  adaptBoostExtraDays?: number
}

/** Global knobs in the adaptation admin panel (taxes, duties, tuning). */
export interface AdaptationEconomy {
  /** Share of gross sale revenue withheld as tax (0..0.5). */
  salesTaxRate: number
  /** Extra fraction on unit purchase cost (0..0.5). */
  supplyDutyRate: number
  /** Scales speed of demand multiplier adaptation (0.25..3). */
  demandSensitivity: number
  /** Multiplier on stage upgrade costs; lower = faster progression (0.25..4). */
  stageProgressFactor: number
  /** Daily inflation on catalog cost and price (0..0.01 = 0–1% per day). */
  dailyInflationRate: number
  /**
   * Reference margin for deriving competitor (market) shelf prices from cost:
   * market ≈ cost / (1 − rate). Does not set our tag price.
   */
  targetMarginRate: number
}

export interface AdaptationState {
  /** Demand multiplier per productId (1 = baseline) */
  demandMultipliers: Record<ProductId, number>
  /** Baseline daily demand units per productId */
  baselineDemand: Record<ProductId, number>
  /** Average competitor shelf price per SKU (cents); drives price elasticity of demand */
  marketPriceCents?: Record<ProductId, MoneyCents>
  economy?: AdaptationEconomy
}

/** Paid order waiting for delivery on arriveOnDay. */
export interface PendingOrder {
  id: string
  storeId: StoreId
  productId: ProductId
  quantity: number
  unitCostCents: MoneyCents
  totalCostCents: MoneyCents
  /** Simulation day when the order was placed; editable only while day === placedOnDay. */
  placedOnDay: number
  arriveOnDay: number
}

/**
 * Per-account anchor for cash reconciliation: the balance at ledger start plus
 * cash effects of operations that were dropped from history by pruning.
 */
export interface CashLedgerAccount {
  /** Balance when the ledger was created (cents). */
  openingCents: MoneyCents
  /** Sum of cash effects of operations no longer present in `operations`. */
  archivedEffectCents: MoneyCents
  /** Cash moved outside operations (debug grants), recorded explicitly. */
  manualAdjustmentCents?: MoneyCents
}

/**
 * Anchor that lets reconcileCompanyCash/reconcileOwnerCash verify balances
 * against operation history. Optional: legacy saves have no anchor and are
 * reported as unverifiable instead of pretending to reconcile.
 */
export interface CashLedger {
  company: CashLedgerAccount
  owner: CashLedgerAccount
}

/**
 * Automation spending for the current simulation day.
 *
 * `runAutomation` resets it when `day` changes and accumulates every
 * successfully placed automation order, so repeated runs on the same day
 * (including the manual "Проверить сейчас" button) share one daily budget.
 */
export interface AutomationBudget {
  /** Simulation day this ledger belongs to. */
  day: number
  /** Automation spend per store on that day (cents). */
  spentByStoreCents: Record<StoreId, MoneyCents>
}

/**
 * Outcome of the last multi-day simulation run that stopped early
 * (for example, when rent could not be paid). Transient: cleared by the next
 * successful run or explicitly by clearSimulationNotice, and not restored
 * from storage.
 */
export interface SimulationRunNotice {
  /** Simulation day that could not be completed. */
  day: number
  code: DomainErrorCode
  /** Human-readable reason shown to the user. */
  message: string
}

export interface SimulationState {
  stage: BusinessStage
  /** Simulation day counter; starts at 1 */
  day: number
  /** Shared company funds (store registers), cents */
  companyCashCents: MoneyCents
  stores: StoreState[]
  catalog: Product[]
  /** Money withdrawn by the owner, cents */
  ownerCashCents: MoneyCents
  operations: Operation[]
  automationRules: AutomationRule[]
  automationUnlocks: AutomationUnlockId[]
  /** Daily sold quantities per product; newest last, max 30 days per SKU */
  salesRolling: Record<ProductId, number[]>
  adaptation: AdaptationState
  /** Paid orders waiting to arrive on arriveOnDay */
  pendingOrders: PendingOrder[]
  /** Number of cash registers (affects demand capacity) */
  cashRegisters: number
  /** Competitors and grid for location-based demand */
  cityMap?: CityMapState
  /** Last N days of gross sale revenue (newest last) */
  dailyRevenueHistory?: DailyRevenueSnapshot[]
  /**
   * Cash reconciliation anchor. Created with a fresh simulation; absent on
   * legacy saves (reconciliation then reports "unverifiable").
   */
  cashLedger?: CashLedger
  /** Why the last simulation run stopped early; null after a successful run. */
  lastRunNotice?: SimulationRunNotice | null
  /** Outstanding debt: taken credit plus rent/storage shortfalls (never negative cash). */
  debtCents?: MoneyCents
  /** Consecutive simulated days ending with debt > 0; collectors act at the threshold. */
  debtOverdueDays?: number
  /** Plot bought for the next stage upgrade; consumed by upgradeStage. */
  purchasedPlacement?: PurchasedPlacement | null
  /** Automation spend for the current day; kept across repeated runs on the same day. */
  automationBudget?: AutomationBudget
}

export interface DailyRevenueSnapshot {
  day: number
  revenueCents: MoneyCents
  unitsSold: number
}

export type OperationType =
  | 'order'
  | 'supply'
  | 'sale'
  | 'withdraw'
  | 'automation'
  | 'automation_unlock'
  | 'rent'
  | 'storage'
  | 'writeoff'
  | 'upgrade'
  | 'register'
  | 'store_open'
  | 'credit'
  | 'debt_repay'
  | 'asset_sale'

export interface OperationBase {
  id: string
  type: OperationType
  storeId: StoreId
  createdAt: string
}

/** Order placed: cash leaves immediately; stock arrives next day. */
export interface OrderOperation extends OperationBase {
  type: 'order'
  productId: ProductId
  quantity: number
  /** Landed cost per unit (base cost + supply duty). */
  unitCostCents: MoneyCents
  totalCostCents: MoneyCents
  /**
   * Supply duty included in totalCostCents above the base catalog cost.
   * Optional: operations saved before schema v5 have no breakdown (treated as 0).
   */
  dutyCents?: MoneyCents
  pendingOrderId: string
}

/** Delivery of a previously paid order: stock in, no cash change. */
export interface SupplyOperation extends OperationBase {
  type: 'supply'
  productId: ProductId
  quantity: number
  unitCostCents: MoneyCents
  totalCostCents: MoneyCents
  pendingOrderId?: string
}

export interface SaleOperation extends OperationBase {
  type: 'sale'
  productId: ProductId
  quantity: number
  /** Tag price per unit before tax. */
  unitPriceCents: MoneyCents
  /** Net revenue actually received (gross − tax). */
  totalRevenueCents: MoneyCents
  /**
   * Tax withheld: gross (unitPriceCents × quantity) − totalRevenueCents.
   * Optional: operations saved before schema v5 have no breakdown (derived on import).
   */
  taxCents?: MoneyCents
}

export interface WithdrawOperation extends OperationBase {
  type: 'withdraw'
  amountCents: MoneyCents
}

export interface AutomationOperation extends OperationBase {
  type: 'automation'
  ruleId: string
  description: string
  relatedOperationId?: string
}

export interface RentOperation extends OperationBase {
  type: 'rent'
  /** Accrued rent; cash actually paid is amountCents - unpaidCents. */
  amountCents: MoneyCents
  /** Shortfall moved to debt because company cash ran out. */
  unpaidCents?: MoneyCents
  description: string
}

export interface StorageOperation extends OperationBase {
  type: 'storage'
  amountCents: MoneyCents
  unpaidCents?: MoneyCents
  description: string
  overCapacity: boolean
  stockUnits: number
  capacityUnits: number
}

export type AssetKind = 'register' | 'unlock' | 'store' | 'stage'

/** Credit taken: cash in, debt up by the same amount. */
export interface CreditOperation extends OperationBase {
  type: 'credit'
  amountCents: MoneyCents
  description: string
}

/** Debt repaid from company cash. */
export interface DebtRepayOperation extends OperationBase {
  type: 'debt_repay'
  amountCents: MoneyCents
  description: string
}

/** Asset sold voluntarily (cash received) or seized by collectors (applied to debt). */
export interface AssetSaleOperation extends OperationBase {
  type: 'asset_sale'
  /** Voluntary: cash received. Seizure: value credited against debt. */
  amountCents: MoneyCents
  assetKind: AssetKind
  cashReceivedCents?: MoneyCents
  appliedToDebtCents?: MoneyCents
  description: string
}

export interface WriteOffOperation extends OperationBase {
  type: 'writeoff'
  productId: ProductId
  quantity: number
  description: string
}

export interface UpgradeOperation extends OperationBase {
  type: 'upgrade'
  amountCents: MoneyCents
  fromStage: BusinessStage
  toStage: BusinessStage
  description: string
}

export interface RegisterOperation extends OperationBase {
  type: 'register'
  amountCents: MoneyCents
  description: string
}

export interface AutomationUnlockOperation extends OperationBase {
  type: 'automation_unlock'
  unlockId: AutomationUnlockId
  amountCents: MoneyCents
  description: string
}

export interface StoreOpenOperation extends OperationBase {
  type: 'store_open'
  amountCents: MoneyCents
  description: string
  position: MapPosition
  acquiredCompetitorId?: string
}

export type Operation =
  | OrderOperation
  | SupplyOperation
  | SaleOperation
  | WithdrawOperation
  | AutomationOperation
  | RentOperation
  | StorageOperation
  | WriteOffOperation
  | UpgradeOperation
  | RegisterOperation
  | AutomationUnlockOperation
  | StoreOpenOperation
  | CreditOperation
  | DebtRepayOperation
  | AssetSaleOperation

export type DomainErrorCode =
  | 'STORE_NOT_FOUND'
  | 'PRODUCT_NOT_FOUND'
  | 'INSUFFICIENT_STOCK'
  | 'INSUFFICIENT_CASH'
  | 'INVALID_QUANTITY'
  | 'INVALID_AMOUNT'
  | 'INVALID_ARRIVAL_DAY'
  | 'PENDING_ORDER_NOT_FOUND'
  | 'PENDING_ORDER_LOCKED'
  | 'STAGE_REQUIREMENTS_NOT_MET'
  | 'ALREADY_MAX_STAGE'
  | 'AUTOMATION_UNLOCK_NOT_AVAILABLE'
  | 'AUTOMATION_RULE_SLOT_LIMIT'
  | 'INVALID_PLACEMENT'
  | 'COMPETITOR_NOT_FOUND'
  | 'PLACEMENT_REQUIRED'
  | 'NETWORK_STORE_LIMIT'

export class DomainError extends Error {
  readonly code: DomainErrorCode

  constructor(code: DomainErrorCode, message: string) {
    super(message)
    this.name = 'DomainError'
    this.code = code
  }
}
