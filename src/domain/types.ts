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
}

export interface StoreStock {
  productId: ProductId
  quantity: number
}

export interface StoreState {
  id: StoreId
  name: string
  stock: StoreStock[]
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
  dailyBudgetCents?: number
  adaptBoostExtraDays?: number
  storeCoverDayBonus?: Record<StoreId, number>
}

export interface AdaptationState {
  /** Demand multiplier per productId (1 = baseline) */
  demandMultipliers: Record<ProductId, number>
  /** Baseline daily demand units per productId */
  baselineDemand: Record<ProductId, number>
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
}

export type OperationType =
  | 'order'
  | 'supply'
  | 'sale'
  | 'withdraw'
  | 'automation'
  | 'automation_unlock'
  | 'rent'
  | 'upgrade'
  | 'register'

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
  unitCostCents: MoneyCents
  totalCostCents: MoneyCents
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
  unitPriceCents: MoneyCents
  totalRevenueCents: MoneyCents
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
  amountCents: MoneyCents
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

export type Operation =
  | OrderOperation
  | SupplyOperation
  | SaleOperation
  | WithdrawOperation
  | AutomationOperation
  | RentOperation
  | UpgradeOperation
  | RegisterOperation
  | AutomationUnlockOperation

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

export class DomainError extends Error {
  readonly code: DomainErrorCode

  constructor(code: DomainErrorCode, message: string) {
    super(message)
    this.name = 'DomainError'
    this.code = code
  }
}
