import { getEffectiveUpgradeCostCents } from './adaptationConfig'
import { adjustCompanyCash, companyCashCents } from './companyCash'
import { applyStorePlacement, ensureCityMap, type StorePlacement } from './cityMap'
import { formatMoney } from './money'
import { resolveAdaptationEconomy } from './adaptationConfig'
import { DEFAULT_BASELINE_DEMAND } from './demand'
import { marketPriceCentsFromCost } from './pricing'
import {
  CASH_REGISTER_COST_CENTS,
  DAILY_RENT_CENTS,
  GREENFIELD_STORE_COST_CENTS,
  NETWORK_UPGRADE_COST_CENTS,
  SHOP_UPGRADE_COST_CENTS,
} from './economy'
import { getStorePlacementCostCents } from './cityMap'

export { buyStorePlacement } from './cityMap'
import {
  DomainError,
  type BusinessStage,
  type Product,
  type RegisterOperation,
  type SimulationState,
  type StoreState,
  type UpgradeOperation,
} from './types'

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
  /** Stage fee only (excluding the plot). */
  upgradeCostCents: number | null
  /** Plot still to pay for (0 when already bought or not needed). Estimated from greenfield. */
  placementCostCents: number | null
  /** Cash needed right now to complete the upgrade via the two-step flow. */
  totalCostCents: number | null
  placementPurchased: boolean
  canBuyPlacement: boolean
  currentDailyRentCents: number
  nextDailyRentCents: number | null
}

export const STAGE_ORDER: BusinessStage[] = ['stall', 'shop', 'network']

export const STAGE_UNLOCKS: Record<BusinessStage, string> = {
  stall: 'Стартовый каталог из 5 SKU, одна точка, заказы прибывают на следующий день.',
  shop: 'Расширенный ассортимент (+5 товаров), адрес на карте города, кассы. Аренда вырастет с 300 ₽ до 2 000 ₽ в день за точку.',
  network:
    'Вторая точка на карте, ещё +10 SKU, открытие новых магазинов и выкуп конкурентов. Аренда — 2 000 ₽ в день за каждую точку.',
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

export function getStageRequirements(
  stage: BusinessStage,
  upgradeCostCents?: number | null,
): StageRequirement[] {
  if (stage === 'stall') {
    const cost = upgradeCostCents ?? SHOP_UPGRADE_COST_CENTS
    return [
      {
        id: 'placement',
        label: `Купить площадку под магазин (от ${formatMoney(GREENFIELD_STORE_COST_CENTS)}) — она оплачивается отдельно и заранее`,
      },
      {
        id: 'cash',
        label: `На счёте компании ≥ ${formatMoney(cost)} за сам переход на этап «Магазин» (площадка уже оплачена)`,
      },
    ]
  }

  if (stage === 'shop') {
    const cost = upgradeCostCents ?? NETWORK_UPGRADE_COST_CENTS
    return [
      {
        id: 'placement',
        label: `Купить площадку под вторую точку сети (от ${formatMoney(GREENFIELD_STORE_COST_CENTS)}) — она оплачивается отдельно и заранее`,
      },
      {
        id: 'cash',
        label: `На счёте компании ≥ ${formatMoney(cost)} за сам переход на этап «Сеть» (площадка уже оплачена)`,
      },
    ]
  }

  return []
}

export function primaryStoreCashCents(state: SimulationState): number {
  return companyCashCents(state)
}

export function evaluateStageProgress(state: SimulationState): StageProgress {
  const current = state.stage
  const next: BusinessStage | null =
    current === 'stall' ? 'shop' : current === 'shop' ? 'network' : null
  const upgradeCostCents = getEffectiveUpgradeCostCents(state, current)

  const purchased =
    next !== null && state.purchasedPlacement?.forStage === next ? state.purchasedPlacement : null
  const placementNeeded =
    next !== null && !purchased && !(current === 'shop' && state.stores.length >= 2)
  const placementCostCents =
    next === null ? null : placementNeeded ? GREENFIELD_STORE_COST_CENTS : 0
  const totalCostCents =
    upgradeCostCents !== null && placementCostCents !== null
      ? upgradeCostCents + placementCostCents
      : null

  const requirements = getStageRequirements(current, upgradeCostCents).map((req) => {
    let met = false
    if (req.id === 'cash' && upgradeCostCents !== null) {
      met = primaryStoreCashCents(state) >= upgradeCostCents
    }
    if (req.id === 'placement') {
      met = !placementNeeded
    }
    return { ...req, met }
  })

  const canUpgrade = next !== null && requirements.every((req) => req.met)
  const canBuyPlacement =
    next !== null && placementNeeded && primaryStoreCashCents(state) >= GREENFIELD_STORE_COST_CENTS

  return {
    current,
    next,
    requirements,
    canUpgrade,
    upgradeCostCents,
    placementCostCents,
    totalCostCents,
    placementPurchased: purchased !== null,
    canBuyPlacement,
    currentDailyRentCents: DAILY_RENT_CENTS[current],
    nextDailyRentCents: next ? DAILY_RENT_CENTS[next] : null,
  }
}

export interface UpgradeStageOptions {
  at: string
  operationId: string
  /** Where to place the primary store (stall→shop) or the new network store (shop→network). */
  placement?: StorePlacement
  /** shop→network: placement for store #2 when it does not exist yet */
  networkStorePlacement?: StorePlacement
}

export function upgradeStage(
  state: SimulationState,
  options: UpgradeStageOptions,
): SimulationState {
  if (state.stage === 'network') {
    throw new DomainError('ALREADY_MAX_STAGE', 'Сеть — максимальный этап, дальше повышать нельзя')
  }

  const progress = evaluateStageProgress(state)
  if (progress.upgradeCostCents === null || progress.next === null) {
    throw new DomainError('ALREADY_MAX_STAGE', 'Сеть — максимальный этап, дальше повышать нельзя')
  }

  const purchased =
    state.purchasedPlacement?.forStage === progress.next ? state.purchasedPlacement : null
  const placementOption =
    state.stage === 'stall' ? options.placement : options.networkStorePlacement
  const effectivePlacement: StorePlacement | undefined =
    placementOption ??
    (purchased
      ? {
          position: purchased.position,
          mode: purchased.mode,
          competitorId: purchased.competitorId,
        }
      : undefined)
  const placementNeeded =
    progress.placementCostCents !== null &&
    progress.placementCostCents > 0 &&
    !(state.stage === 'shop' && state.stores.length >= 2)

  if (placementNeeded && !effectivePlacement) {
    throw new DomainError(
      'PLACEMENT_REQUIRED',
      'Сначала купите площадку под магазин, затем оплачивайте сам переход этапа',
    )
  }

  // Cash gate: bought plot → stage fee only; legacy combined placement → fee + plot price.
  const cashNeeded =
    progress.upgradeCostCents +
    (purchased || !placementNeeded
      ? 0
      : getStorePlacementCostCents(
          effectivePlacement!.mode,
          effectivePlacement!.competitorId,
          ensureCityMap(state).cityMap,
        ))
  if (primaryStoreCashCents(state) < cashNeeded) {
    throw new DomainError(
      'STAGE_REQUIREMENTS_NOT_MET',
      `Недостаточно средств в кассе для перехода на следующий этап (нужно ${formatMoney(cashNeeded)}, из них площадка — отдельно)`,
    )
  }

  const primary = state.stores[0]
  if (!primary) {
    throw new DomainError('STORE_NOT_FOUND', 'Нет магазина для оплаты перехода')
  }

  const cost = progress.upgradeCostCents
  let next = ensureCityMap(state)
  next = { ...next, purchasedPlacement: null }

  next = adjustCompanyCash(
    next,
    -cost,
    'Недостаточно средств компании для оплаты перехода на следующий этап',
  )

  const renamedPrimary: StoreState = {
    ...primary,
    name: state.stage === 'stall' ? 'Магазин №1' : primary.name,
  }

  next = {
    ...next,
    stores: next.stores.map((store, index) => (index === 0 ? renamedPrimary : store)),
  }

  const upgradeOp: UpgradeOperation = {
    id: options.operationId,
    type: 'upgrade',
    storeId: renamedPrimary.id,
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
    const expanded = expandCatalog(next, 'shop', SHOP_EXTRA_PRODUCTS)
    return applyStorePlacement(expanded, effectivePlacement!, {
      targetStoreId: renamedPrimary.id,
      // Plot already paid for via buyStorePlacement → charge 0 now.
      extraCostCents: purchased ? -purchased.costCents : 0,
      at: options.at,
      operationId: `${options.operationId}-place`,
      operationDescription: purchased
        ? 'Открытие магазина на купленной площадке'
        : 'Открытие магазина на карте города',
    })
  }

  let network = expandCatalog(next, 'network', NETWORK_EXTRA_PRODUCTS)
  if (network.stores.length < 2 && effectivePlacement && placementNeeded) {
    network = applyStorePlacement(network, effectivePlacement, {
      extraCostCents: purchased ? -purchased.costCents : 0,
      at: options.at,
      operationId: `${options.operationId}-store2`,
      operationDescription: purchased
        ? 'Вторая точка сети на купленной площадке'
        : 'Вторая точка сети на карте города',
    })
  } else {
    network = ensureNetworkStores(network)
  }
  return network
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
  if (state.stage === 'stall') {
    throw new DomainError(
      'STAGE_REQUIREMENTS_NOT_MET',
      'Покупка кассы доступна после перехода на этап «Магазин»',
    )
  }

  const storeId = options.storeId ?? state.stores[0]?.id
  if (!storeId) {
    throw new DomainError('STORE_NOT_FOUND', 'Нет магазина для покупки кассы')
  }

  const store = state.stores.find((item) => item.id === storeId)
  if (!store) {
    throw new DomainError('STORE_NOT_FOUND', `Магазин ${storeId} не найден`)
  }

  const paid = adjustCompanyCash(
    state,
    -CASH_REGISTER_COST_CENTS,
    `Недостаточно средств компании для покупки кассы (${CASH_REGISTER_COST_CENTS / 100} ₽)`,
  )

  const operation: RegisterOperation = {
    id: options.operationId,
    type: 'register',
    storeId: store.id,
    createdAt: options.at,
    amountCents: CASH_REGISTER_COST_CENTS,
    description: `Покупка кассы №${state.cashRegisters + 1}`,
  }

  return {
    ...paid,
    cashRegisters: paid.cashRegisters + 1,
    operations: [...paid.operations, operation],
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
  const marketPriceCents = { ...(state.adaptation.marketPriceCents ?? {}) }
  const marginRate = resolveAdaptationEconomy(state.adaptation).targetMarginRate

  for (const product of toAdd) {
    demandMultipliers[product.id] = 1
    baselineDemand[product.id] = DEFAULT_BASELINE_DEMAND[product.id] ?? 3
    marketPriceCents[product.id] = marketPriceCentsFromCost(product.costCents, marginRate)
  }

  return {
    ...state,
    stage,
    catalog: [...state.catalog, ...toAdd.map((p) => ({ ...p }))],
    adaptation: {
      ...state.adaptation,
      demandMultipliers,
      baselineDemand,
      marketPriceCents,
    },
  }
}

function ensureNetworkStores(state: SimulationState): SimulationState {
  if (state.stores.length >= 2) return state

  const secondStore: StoreState = {
    id: 'store-2',
    name: 'Магазин №2',
    stockLots: [],
  }

  return {
    ...state,
    stores: [...state.stores, secondStore],
  }
}
