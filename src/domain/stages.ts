import { DEFAULT_BASELINE_DEMAND } from './demand'
import {
  CASH_REGISTER_COST_CENTS,
  NETWORK_UPGRADE_COST_CENTS,
  SHOP_UPGRADE_COST_CENTS,
} from './economy'
import {
  DomainError,
  type BusinessStage,
  type Product,
  type RegisterOperation,
  type SimulationState,
  type StoreState,
  type UpgradeOperation,
} from './types'

/** Starting cash for the second store when upgrading to network. */
export const NETWORK_SECOND_STORE_CASH_CENTS = 5_000_000 // 50 000 ₽

export const SHOP_EXTRA_PRODUCTS: Product[] = [
  { id: 'prod-butter', name: 'Масло', costCents: 15_000, priceCents: 22_000 },
  { id: 'prod-sausage', name: 'Колбаса', costCents: 35_000, priceCents: 50_000 },
  { id: 'prod-juice', name: 'Сок', costCents: 8_000, priceCents: 12_000 },
  { id: 'prod-yogurt', name: 'Йогурт', costCents: 6_000, priceCents: 9_000 },
  { id: 'prod-cookies', name: 'Печенье', costCents: 5_000, priceCents: 8_000 },
]

export const NETWORK_EXTRA_PRODUCTS: Product[] = [
  { id: 'prod-tea', name: 'Чай', costCents: 12_000, priceCents: 18_000 },
  { id: 'prod-coffee', name: 'Кофе', costCents: 25_000, priceCents: 40_000 },
  { id: 'prod-sugar', name: 'Сахар', costCents: 5_500, priceCents: 8_500 },
  { id: 'prod-flour', name: 'Мука', costCents: 5_000, priceCents: 8_000 },
  { id: 'prod-buckwheat', name: 'Гречка', costCents: 7_500, priceCents: 12_000 },
  { id: 'prod-rice', name: 'Рис', costCents: 7_000, priceCents: 11_000 },
  { id: 'prod-pasta', name: 'Макароны', costCents: 6_500, priceCents: 10_000 },
  { id: 'prod-sour-cream', name: 'Сметана', costCents: 9_500, priceCents: 14_500 },
  { id: 'prod-cottage-cheese', name: 'Творог', costCents: 13_000, priceCents: 19_000 },
  { id: 'prod-kefir', name: 'Кефир', costCents: 7_000, priceCents: 10_500 },
]

export interface StageRequirement {
  id: string
  label: string
}

export interface StageRequirementStatus extends StageRequirement {
  met: boolean
}

export interface StageProgress {
  current: BusinessStage
  next: BusinessStage | null
  requirements: StageRequirementStatus[]
  canUpgrade: boolean
  upgradeCostCents: number | null
}

export const STAGE_ORDER: BusinessStage[] = ['stall', 'shop', 'network']

export const STAGE_UNLOCKS: Record<BusinessStage, string> = {
  stall: 'Стартовый каталог из 5 SKU, одна точка, заказы прибывают на следующий день.',
  shop: 'Расширенный ассортимент (+5 товаров), схема с кассами, аренда магазина.',
  network: 'Вторая точка, ещё +10 SKU, выбор магазина в заказах.',
}

export function getUpgradeCostCents(from: BusinessStage): number | null {
  if (from === 'stall') return SHOP_UPGRADE_COST_CENTS
  if (from === 'shop') return NETWORK_UPGRADE_COST_CENTS
  return null
}

/** Requirements that unlock reaching `target` (empty for the starting stage). */
export function getRequirementsToReach(target: BusinessStage): StageRequirement[] {
  if (target === 'stall') return []
  if (target === 'shop') return getStageRequirements('stall')
  return getStageRequirements('shop')
}

export function getStageRequirements(stage: BusinessStage): StageRequirement[] {
  if (stage === 'stall') {
    return [
      {
        id: 'cash',
        label: `В кассе первого магазина ≥ ${SHOP_UPGRADE_COST_CENTS / 100} ₽ на открытие магазина`,
      },
    ]
  }

  if (stage === 'shop') {
    return [
      {
        id: 'cash',
        label: `В кассе первого магазина ≥ ${NETWORK_UPGRADE_COST_CENTS / 100} ₽ на открытие сети`,
      },
    ]
  }

  return []
}

export function primaryStoreCashCents(state: SimulationState): number {
  return state.stores[0]?.cashCents ?? 0
}

export function evaluateStageProgress(state: SimulationState): StageProgress {
  const current = state.stage
  const next: BusinessStage | null =
    current === 'stall' ? 'shop' : current === 'shop' ? 'network' : null
  const upgradeCostCents = getUpgradeCostCents(current)

  const requirements = getStageRequirements(current).map((req) => {
    let met = false
    if (req.id === 'cash' && upgradeCostCents !== null) {
      met = primaryStoreCashCents(state) >= upgradeCostCents
    }
    return { ...req, met }
  })

  const canUpgrade = next !== null && requirements.every((req) => req.met)

  return { current, next, requirements, canUpgrade, upgradeCostCents }
}

export interface UpgradeStageOptions {
  at: string
  operationId: string
}

export function upgradeStage(
  state: SimulationState,
  options: UpgradeStageOptions,
): SimulationState {
  if (state.stage === 'network') {
    throw new DomainError('ALREADY_MAX_STAGE', 'Сеть — максимальный этап, дальше повышать нельзя')
  }

  const progress = evaluateStageProgress(state)
  if (!progress.canUpgrade || progress.upgradeCostCents === null || progress.next === null) {
    throw new DomainError(
      'STAGE_REQUIREMENTS_NOT_MET',
      'Недостаточно средств в кассе для перехода на следующий этап',
    )
  }

  const primary = state.stores[0]
  if (!primary) {
    throw new DomainError('STORE_NOT_FOUND', 'Нет магазина для оплаты перехода')
  }

  const cost = progress.upgradeCostCents
  if (primary.cashCents < cost) {
    throw new DomainError('INSUFFICIENT_CASH', 'Недостаточно средств для оплаты перехода')
  }

  const paidPrimary: StoreState = {
    ...primary,
    cashCents: primary.cashCents - cost,
    name: state.stage === 'stall' ? 'Магазин №1' : primary.name,
  }

  let next: SimulationState = {
    ...state,
    stores: state.stores.map((store, index) => (index === 0 ? paidPrimary : store)),
  }

  const upgradeOp: UpgradeOperation = {
    id: options.operationId,
    type: 'upgrade',
    storeId: paidPrimary.id,
    createdAt: options.at,
    amountCents: cost,
    fromStage: state.stage,
    toStage: progress.next,
    description: `Переход ${state.stage} → ${progress.next}`,
  }

  next = {
    ...next,
    operations: [...next.operations, upgradeOp],
  }

  if (state.stage === 'stall') {
    return expandCatalog(next, 'shop', SHOP_EXTRA_PRODUCTS)
  }

  return ensureNetworkStores(expandCatalog(next, 'network', NETWORK_EXTRA_PRODUCTS))
}

export interface BuyCashRegisterOptions {
  at: string
  operationId: string
  storeId?: string
}

/** Buys an extra cash register from the primary (or given) store cash. */
export function buyCashRegister(
  state: SimulationState,
  options: BuyCashRegisterOptions,
): SimulationState {
  const storeId = options.storeId ?? state.stores[0]?.id
  if (!storeId) {
    throw new DomainError('STORE_NOT_FOUND', 'Нет магазина для покупки кассы')
  }

  const store = state.stores.find((item) => item.id === storeId)
  if (!store) {
    throw new DomainError('STORE_NOT_FOUND', `Магазин ${storeId} не найден`)
  }

  if (store.cashCents < CASH_REGISTER_COST_CENTS) {
    throw new DomainError(
      'INSUFFICIENT_CASH',
      `Недостаточно средств для покупки кассы (${CASH_REGISTER_COST_CENTS / 100} ₽)`,
    )
  }

  const nextStore: StoreState = {
    ...store,
    cashCents: store.cashCents - CASH_REGISTER_COST_CENTS,
  }

  const operation: RegisterOperation = {
    id: options.operationId,
    type: 'register',
    storeId: store.id,
    createdAt: options.at,
    amountCents: CASH_REGISTER_COST_CENTS,
    description: `Покупка кассы №${state.cashRegisters + 1}`,
  }

  return {
    ...state,
    cashRegisters: state.cashRegisters + 1,
    stores: state.stores.map((item) => (item.id === store.id ? nextStore : item)),
    operations: [...state.operations, operation],
  }
}

function expandCatalog(
  state: SimulationState,
  stage: BusinessStage,
  extras: Product[],
): SimulationState {
  const existingIds = new Set(state.catalog.map((p) => p.id))
  const toAdd = extras.filter((p) => !existingIds.has(p.id))

  const demandMultipliers = { ...state.adaptation.demandMultipliers }
  const baselineDemand = { ...state.adaptation.baselineDemand }

  for (const product of toAdd) {
    demandMultipliers[product.id] = 1
    baselineDemand[product.id] = DEFAULT_BASELINE_DEMAND[product.id] ?? 3
  }

  return {
    ...state,
    stage,
    catalog: [...state.catalog, ...toAdd.map((p) => ({ ...p }))],
    adaptation: {
      demandMultipliers,
      baselineDemand,
    },
  }
}

function ensureNetworkStores(state: SimulationState): SimulationState {
  if (state.stores.length >= 2) return state

  const secondStore: StoreState = {
    id: 'store-2',
    name: 'Магазин №2',
    cashCents: NETWORK_SECOND_STORE_CASH_CENTS,
    stock: [],
  }

  return {
    ...state,
    stores: [...state.stores, secondStore],
  }
}
