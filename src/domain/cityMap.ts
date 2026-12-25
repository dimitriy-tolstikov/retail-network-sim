import {
  ensureCityLayout,
  getCityCellKind,
  getPopulationDemandFactor,
  isRetailPlacementCell,
  pickDefaultCompetitorPositions,
  buildCityLayout,
  pickCityLayoutVariantFromSeed,
  pickDefaultStallPosition,
} from './cityLayout'
import { resolveAdaptationEconomy } from './adaptationConfig'
import { adjustCompanyCash } from './companyCash'
import { formatMoney } from './money'
import { marketPriceCentsFromCost, priceCentsForTargetMargin } from './pricing'
import {
  ACQUIRE_COMPETITOR_PREMIUM_MULTIPLIER,
  CITY_MAP_HEIGHT,
  CITY_MAP_WIDTH,
  COMPETITOR_INFLUENCE_RADIUS,
  GREENFIELD_STORE_COST_CENTS,
  MAX_NETWORK_STORES,
  NETWORK_EXTRA_STORE_COST_CENTS,
} from './economy'
import {
  DomainError,
  type AdaptationState,
  type CityLayoutVariant,
  type CityMapState,
  type CompetitorStore,
  type MapPosition,
  type Product,
  type SimulationState,
  type StoreOpenOperation,
  type StoreState,
} from './types'

export type { MapPosition } from './types'

export { CITY_MAP_WIDTH, CITY_MAP_HEIGHT, COMPETITOR_INFLUENCE_RADIUS }

const COMPETITOR_BRANDS = [
  'Виктория',
  'Семёрочка',
  'МаркетХ',
  'ДоброМ',
  'У дома',
  'Копеечка',
] as const

export type StorePlacementMode = 'greenfield' | 'acquire'

export interface StorePlacement {
  position: MapPosition
  mode: StorePlacementMode
  /** Required when mode is acquire */
  competitorId?: string
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function isInsideMapBounds(pos: MapPosition, cityMap: CityMapState): boolean {
  return (
    Number.isInteger(pos.x) &&
    Number.isInteger(pos.y) &&
    pos.x >= 0 &&
    pos.y >= 0 &&
    pos.x < cityMap.width &&
    pos.y < cityMap.height
  )
}

function isValidCell(pos: MapPosition, cityMap: CityMapState): boolean {
  if (!isInsideMapBounds(pos, cityMap)) {
    return false
  }
  const kind = getCityCellKind(cityMap, pos)
  return kind !== 'void'
}

export function mapDistance(a: MapPosition, b: MapPosition): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

function competitorPricesForCatalog(
  catalog: Product[],
  adaptation: AdaptationState,
): Record<string, number> {
  const economy = resolveAdaptationEconomy(adaptation)
  const prices: Record<string, number> = {}
  for (const product of catalog) {
    const stored = adaptation.marketPriceCents?.[product.id]
    prices[product.id] =
      stored && stored > 0
        ? stored
        : marketPriceCentsFromCost(product.costCents, economy.targetMarginRate)
  }
  return prices
}

function estimateCompetitorDailyRevenue(
  catalog: Product[],
  prices: Record<string, number>,
  baselineDemand: Record<string, number>,
): number {
  let total = 0
  for (const product of catalog) {
    const baseline = baselineDemand[product.id] ?? 0
    const price = prices[product.id] ?? product.priceCents
    total += baseline * 0.55 * price
  }
  return Math.round(total)
}

function defaultLayoutVariantSeed(catalog: Product[]): number {
  let seed = catalog.length * 17
  for (const product of catalog) {
    seed += product.id.length * 13 + product.name.length
  }
  return seed
}

export interface CreateCityMapOptions {
  layoutVariant?: CityLayoutVariant
  /** Non-zero seed randomizes shoreline and district micro-layout. */
  generationSeed?: number
}

export function createRandomMapGenerationSeed(): number {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const buf = new Uint32Array(1)
    globalThis.crypto.getRandomValues(buf)
    const value = buf[0]
    return value !== undefined && value !== 0 ? value : 1
  }
  return ((Date.now() & 0xffff_ffff) ^ Math.floor(Math.random() * 0xffff_ffff)) >>> 0 || 1
}

function combineMapGenerationSeed(catalog: Product[], generationSeed: number): number {
  return defaultLayoutVariantSeed(catalog) + generationSeed * 2_654_435_761
}

export function createDefaultCityMap(
  catalog: Product[],
  adaptation: AdaptationState,
  options?: CreateCityMapOptions | CityLayoutVariant,
): CityMapState {
  const normalized: CreateCityMapOptions =
    typeof options === 'string' ? { layoutVariant: options } : (options ?? {})
  const generationSeed = normalized.generationSeed ?? 0
  const variant =
    normalized.layoutVariant ??
    pickCityLayoutVariantFromSeed(combineMapGenerationSeed(catalog, generationSeed))
  const layout = buildCityLayout(CITY_MAP_WIDTH, CITY_MAP_HEIGHT, variant, generationSeed)
  const cells = layout.cells
  const draftMap: CityMapState = {
    width: CITY_MAP_WIDTH,
    height: CITY_MAP_HEIGHT,
    competitors: [],
    cells,
    districts: layout.districts,
    layoutVariant: variant,
  }
  const positions = pickDefaultCompetitorPositions(draftMap, COMPETITOR_BRANDS.length)
  const prices = competitorPricesForCatalog(catalog, adaptation)
  const competitors: CompetitorStore[] = []

  for (let index = 0; index < Math.min(positions.length, COMPETITOR_BRANDS.length); index += 1) {
    const brand = COMPETITOR_BRANDS[index]!
    const position = positions[index]!
    const rivalPrices = { ...prices }
    for (const product of catalog) {
      const jitter = 0.94 + (index % 5) * 0.03
      rivalPrices[product.id] = Math.round((rivalPrices[product.id] ?? product.priceCents) * jitter)
    }
    competitors.push({
      id: `rival-${index + 1}`,
      name: `Магазин ${brand}`,
      brand,
      position,
      priceCents: rivalPrices,
      estimatedDailyRevenueCents: estimateCompetitorDailyRevenue(
        catalog,
        rivalPrices,
        adaptation.baselineDemand,
      ),
    })
  }

  return {
    width: CITY_MAP_WIDTH,
    height: CITY_MAP_HEIGHT,
    cells,
    districts: layout.districts,
    competitors,
    layoutVariant: variant,
  }
}

export function ensureCityMap(state: SimulationState): SimulationState {
  let next = state
  let cityMap = next.cityMap
  if (!cityMap) {
    next = {
      ...next,
      cityMap: { ...createDefaultCityMap(next.catalog, next.adaptation), mapCreated: true },
      dailyRevenueHistory: next.dailyRevenueHistory ?? [],
    }
  } else {
    const layout = ensureCityLayout(cityMap)
    if (layout !== cityMap) {
      next = { ...next, cityMap: { ...layout, mapCreated: true } }
    } else if (!cityMap.mapCreated) {
      // Legacy saves: mark existing map as created without regenerating terrain.
      next = { ...next, cityMap: { ...cityMap, mapCreated: true } }
    }
  }
  return ensureStallStorePositions(next)
}

/** Assigns street/park on the outskirts (near low-density housing) to stall stores missing an address. */
export function ensureStallStorePositions(state: SimulationState): SimulationState {
  if (state.stage !== 'stall') {
    return state
  }
  const missing = state.stores.some((s) => !s.position)
  if (!missing) {
    return state
  }

  const cityMap = state.cityMap
  if (!cityMap) {
    return state
  }
  const taken: MapPosition[] = [
    ...cityMap.competitors.map((c) => c.position),
    ...state.stores.map((s) => s.position).filter((p): p is MapPosition => p != null),
  ]
  const stores = state.stores.map((store) => {
    if (store.position) {
      return store
    }
    const spot = pickDefaultStallPosition(cityMap, taken)
    if (!spot) {
      return store
    }
    taken.push(spot)
    return { ...store, position: { ...spot } }
  })

  return { ...state, stores }
}

export function getCityMap(state: SimulationState): CityMapState {
  return ensureCityMap(state).cityMap!
}

function occupantAt(
  state: SimulationState,
  position: MapPosition,
  ignoreStoreId?: string,
): 'player' | 'competitor' | null {
  for (const store of state.stores) {
    if (store.id === ignoreStoreId || !store.position) continue
    if (store.position.x === position.x && store.position.y === position.y) {
      return 'player'
    }
  }
  const cityMap = getCityMap(state)
  for (const rival of cityMap.competitors) {
    if (rival.position.x === position.x && rival.position.y === position.y) {
      return 'competitor'
    }
  }
  return null
}

export function canPlaceGreenfieldStore(state: SimulationState, position: MapPosition): boolean {
  const cityMap = getCityMap(state)
  if (!isValidCell(position, cityMap)) return false
  if (!isRetailPlacementCell(getCityCellKind(cityMap, position))) return false
  return occupantAt(state, position) === null
}

export function getStorePlacementCostCents(
  mode: StorePlacementMode,
  competitorId?: string,
  cityMap?: CityMapState,
): number {
  if (mode === 'greenfield') {
    return GREENFIELD_STORE_COST_CENTS
  }
  const rival = cityMap?.competitors.find((c) => c.id === competitorId)
  const base = rival?.estimatedDailyRevenueCents ?? GREENFIELD_STORE_COST_CENTS * 3
  return Math.max(
    GREENFIELD_STORE_COST_CENTS * ACQUIRE_COMPETITOR_PREMIUM_MULTIPLIER,
    Math.round(base * ACQUIRE_COMPETITOR_PREMIUM_MULTIPLIER),
  )
}

export function assertValidPlacement(state: SimulationState, placement: StorePlacement): void {
  const cityMap = getCityMap(state)
  if (!isValidCell(placement.position, cityMap)) {
    throw new DomainError('INVALID_PLACEMENT', 'Точка за пределами карты города')
  }

  if (placement.mode === 'acquire') {
    if (!placement.competitorId) {
      throw new DomainError('INVALID_PLACEMENT', 'Укажите магазин конкурента для выкупа')
    }
    const rival = cityMap.competitors.find((c) => c.id === placement.competitorId)
    if (!rival) {
      throw new DomainError('COMPETITOR_NOT_FOUND', 'Конкурент не найден на карте')
    }
    if (rival.position.x !== placement.position.x || rival.position.y !== placement.position.y) {
      throw new DomainError('INVALID_PLACEMENT', 'Координаты не совпадают с магазином конкурента')
    }
    return
  }

  if (!isRetailPlacementCell(getCityCellKind(cityMap, placement.position))) {
    throw new DomainError(
      'INVALID_PLACEMENT',
      'Помещение под магазин можно купить только в торговой зоне дома',
    )
  }
  if (!canPlaceGreenfieldStore(state, placement.position)) {
    throw new DomainError('INVALID_PLACEMENT', 'Клетка занята — выберите другую точку')
  }
}

function nextStoreId(state: SimulationState): string {
  let index = state.stores.length + 1
  while (state.stores.some((s) => s.id === `store-${index}`)) {
    index += 1
  }
  return `store-${index}`
}

export function applyStorePlacement(
  state: SimulationState,
  placement: StorePlacement,
  options: {
    targetStoreId?: string
    newStoreName?: string
    extraCostCents?: number
    at: string
    operationId: string
    operationDescription: string
  },
): SimulationState {
  assertValidPlacement(state, placement)
  const cityMap = getCityMap(state)
  const placementCost =
    (options.extraCostCents ?? 0) +
    getStorePlacementCostCents(placement.mode, placement.competitorId, cityMap)

  let next = adjustCompanyCash(
    state,
    -placementCost,
    'Недостаточно средств компании для открытия точки на карте',
  )

  let rivals = cityMap.competitors
  if (placement.mode === 'acquire' && placement.competitorId) {
    rivals = rivals.filter((c) => c.id !== placement.competitorId)
  }

  next = {
    ...next,
    cityMap: {
      ...cityMap,
      competitors: rivals,
    },
  }

  const position = { ...placement.position }

  if (options.targetStoreId) {
    next = {
      ...next,
      stores: next.stores.map((store) =>
        store.id === options.targetStoreId ? { ...store, position } : store,
      ),
    }
  } else {
    const id = nextStoreId(next)
    const store: StoreState = {
      id,
      name: options.newStoreName ?? `Магазин №${next.stores.length + 1}`,
      stockLots: [],
      position,
    }
    next = {
      ...next,
      stores: [...next.stores, store],
    }
  }

  if (placementCost > 0) {
    const op: StoreOpenOperation = {
      id: options.operationId,
      type: 'store_open',
      storeId: options.targetStoreId ?? next.stores[next.stores.length - 1]!.id,
      createdAt: options.at,
      amountCents: placementCost,
      description: options.operationDescription,
      position,
      ...(placement.competitorId ? { acquiredCompetitorId: placement.competitorId } : {}),
    }
    next = {
      ...next,
      operations: [...next.operations, op],
    }
  }

  return next
}

export interface BuyStorePlacementOptions {
  placement: StorePlacement
  at: string
  operationId: string
}

/**
 * Step 1 of a stage upgrade: buy the plot only. The stage does not change and
 * no store is placed yet; upgradeStage later spends the plot and charges the
 * stage fee separately.
 */
export function buyStorePlacement(
  state: SimulationState,
  options: BuyStorePlacementOptions,
): SimulationState {
  if (state.stage === 'network') {
    throw new DomainError(
      'STAGE_REQUIREMENTS_NOT_MET',
      'На этапе «Сеть» новые точки открываются через покупку точки, а не площадки под этап',
    )
  }
  if (state.purchasedPlacement) {
    throw new DomainError(
      'INVALID_PLACEMENT',
      'Площадка под следующий этап уже куплена — сначала оплатите переход этапа',
    )
  }
  if (state.stage === 'shop' && state.stores.length >= 2) {
    throw new DomainError('INVALID_PLACEMENT', 'Вторая точка уже есть — площадка под сеть не нужна')
  }
  assertValidPlacement(state, options.placement)
  const cityMap = getCityMap(state)
  const costCents = getStorePlacementCostCents(
    options.placement.mode,
    options.placement.competitorId,
    cityMap,
  )
  const paid = adjustCompanyCash(
    state,
    -costCents,
    `Недостаточно средств компании для покупки площадки (${formatMoney(costCents)})`,
  )
  const forStage = state.stage === 'stall' ? 'shop' : 'network'
  const op: StoreOpenOperation = {
    id: options.operationId,
    type: 'store_open',
    storeId: state.stores[0]!.id,
    createdAt: options.at,
    amountCents: costCents,
    description:
      state.stage === 'stall'
        ? 'Покупка площадки под магазин (этап ещё не оплачен)'
        : 'Покупка площадки под вторую точку сети (этап ещё не оплачен)',
    position: { ...options.placement.position },
    ...(options.placement.competitorId
      ? { acquiredCompetitorId: options.placement.competitorId }
      : {}),
  }
  return {
    ...paid,
    purchasedPlacement: {
      position: { ...options.placement.position },
      mode: options.placement.mode,
      ...(options.placement.competitorId ? { competitorId: options.placement.competitorId } : {}),
      costCents,
      purchasedOnDay: state.day,
      forStage,
    },
    operations: [...paid.operations, op],
  }
}

export interface AcquireCompetitorOptions {
  at: string
  operationId: string
  storeName?: string
}

export function acquireCompetitorStore(
  state: SimulationState,
  competitorId: string,
  options: AcquireCompetitorOptions,
): SimulationState {
  if (state.stage !== 'network' && state.stage !== 'shop') {
    throw new DomainError(
      'STAGE_REQUIREMENTS_NOT_MET',
      'Выкуп конкурента доступен с этапа «Магазин»',
    )
  }

  const cityMap = getCityMap(state)
  const rival = cityMap.competitors.find((c) => c.id === competitorId)
  if (!rival) {
    throw new DomainError('COMPETITOR_NOT_FOUND', 'Конкурент не найден')
  }

  if (state.stores.length >= MAX_NETWORK_STORES) {
    throw new DomainError('NETWORK_STORE_LIMIT', `Лимит сети — ${MAX_NETWORK_STORES} магазинов`)
  }

  return applyStorePlacement(
    state,
    {
      position: { ...rival.position },
      mode: 'acquire',
      competitorId,
    },
    {
      newStoreName: options.storeName ?? rival.name,
      at: options.at,
      operationId: options.operationId,
      operationDescription: `Выкуп конкурента: ${rival.brand}`,
    },
  )
}

export interface OpenNetworkStoreOptions {
  position: MapPosition
  mode: StorePlacementMode
  competitorId?: string
  storeName?: string
  at: string
  operationId: string
}

export function openNetworkStoreAt(
  state: SimulationState,
  options: OpenNetworkStoreOptions,
): SimulationState {
  if (state.stage !== 'network') {
    throw new DomainError('STAGE_REQUIREMENTS_NOT_MET', 'Новые точки открываются на этапе «Сеть»')
  }
  if (state.stores.length >= MAX_NETWORK_STORES) {
    throw new DomainError('NETWORK_STORE_LIMIT', `Лимит сети — ${MAX_NETWORK_STORES} магазинов`)
  }

  return applyStorePlacement(
    state,
    {
      position: options.position,
      mode: options.mode,
      competitorId: options.competitorId,
    },
    {
      extraCostCents: NETWORK_EXTRA_STORE_COST_CENTS,
      newStoreName: options.storeName,
      at: options.at,
      operationId: options.operationId,
      operationDescription:
        options.mode === 'acquire' ? 'Открытие сети: выкуп точки' : 'Открытие новой точки сети',
    },
  )
}

/** Average catalog price similarity 0..1 vs a rival shelf (same prices → 1). */
export function catalogPriceSimilarityToRival(
  state: SimulationState,
  rival: CompetitorStore,
): number {
  let sum = 0
  let count = 0
  for (const product of state.catalog) {
    const our = product.priceCents
    const their = rival.priceCents[product.id] ?? our
    if (our <= 0 || their <= 0) continue
    const ratio = Math.min(our, their) / Math.max(our, their)
    sum += ratio
    count += 1
  }
  if (count === 0) return 1
  const avgRatio = sum / count
  return clamp((avgRatio - 0.7) / 0.3, 0, 1)
}

/** Rival proximity + own-store cannibalization penalty (higher = busier area). */
export function competitionPenaltyAt(
  state: SimulationState,
  position: MapPosition,
  ignoreStoreId?: string,
): number {
  const cityMap = getCityMap(state)
  let penalty = 0

  for (const rival of cityMap.competitors) {
    const d = mapDistance(position, rival.position)
    if (d > COMPETITOR_INFLUENCE_RADIUS) continue
    const proximity = Math.exp(-d / 1.75)
    const priceSim = catalogPriceSimilarityToRival(state, rival)
    penalty += proximity * priceSim * 0.24
  }

  for (const other of state.stores) {
    if (other.id === ignoreStoreId || !other.position) continue
    const d = mapDistance(position, other.position)
    if (d <= 0.01) continue
    if (d < 2.5) {
      penalty += 0.08 * Math.exp(-d)
    }
  }

  return penalty
}

export function getProximityDemandFactor(state: SimulationState, store: StoreState): number {
  if (!store.position) {
    return 1
  }

  const competition = clamp(1 - competitionPenaltyAt(state, store.position, store.id), 0.35, 1)
  const population = getPopulationDemandFactor(getCityMap(state), store.position)
  return clamp(competition * population, 0.3, 1.4)
}

function globalMarketPriceCents(state: SimulationState, productId: string): number {
  const stored = state.adaptation.marketPriceCents?.[productId]
  if (stored !== undefined && stored > 0) {
    return stored
  }
  const product = state.catalog.find((item) => item.id === productId)
  if (!product) {
    return 1
  }
  const economy = resolveAdaptationEconomy(state.adaptation)
  return Math.max(
    product.costCents,
    priceCentsForTargetMargin(product.costCents, economy.targetMarginRate),
  )
}

export function getLocalizedMarketPriceCents(
  state: SimulationState,
  storeId: string,
  productId: string,
): number {
  const store = state.stores.find((s) => s.id === storeId)
  const global = globalMarketPriceCents(state, productId)
  if (!store?.position) {
    return global
  }

  const cityMap = getCityMap(state)
  let weighted = 0
  let weightSum = 0

  for (const rival of cityMap.competitors) {
    const d = mapDistance(store.position, rival.position)
    if (d > COMPETITOR_INFLUENCE_RADIUS * 1.5) continue
    const w = 1 / (0.35 + d * d)
    const price = rival.priceCents[productId] ?? global
    weighted += w * price
    weightSum += w
  }

  if (weightSum <= 0) {
    return global
  }

  const local = weighted / weightSum
  return Math.round(local * 0.65 + global * 0.35)
}

/** Nudge competitor prices and refresh turnover estimates (deterministic from day). */
export function simulateCompetitorEconomyDay(state: SimulationState): SimulationState {
  const cityMap = getCityMap(state)
  const day = state.day
  const competitors = cityMap.competitors.map((rival, index) => {
    const priceCents = { ...rival.priceCents }
    for (const product of state.catalog) {
      const current = priceCents[product.id] ?? product.priceCents
      const wave = Math.sin((day + index * 3 + product.id.length) * 0.17) * 0.012
      const next = Math.round(current * (1 + wave))
      priceCents[product.id] = Math.max(product.costCents, next)
    }
    return {
      ...rival,
      priceCents,
      estimatedDailyRevenueCents: estimateCompetitorDailyRevenue(
        state.catalog,
        priceCents,
        state.adaptation.baselineDemand,
      ),
    }
  })

  const marketPriceCents = { ...(state.adaptation.marketPriceCents ?? {}) }
  for (const product of state.catalog) {
    let sum = 0
    let n = 0
    for (const rival of competitors) {
      sum += rival.priceCents[product.id] ?? product.priceCents
      n += 1
    }
    if (n > 0) {
      marketPriceCents[product.id] = Math.round(sum / n)
    }
  }

  return {
    ...state,
    cityMap: { ...cityMap, competitors },
    adaptation: {
      ...state.adaptation,
      marketPriceCents,
    },
  }
}

export function isUnlockGrantedForIntel(
  state: SimulationState,
  kind: 'prices' | 'turnover' | 'dashboard',
): boolean {
  const unlocks = state.automationUnlocks
  if (kind === 'prices') {
    return unlocks.includes('intel-price-monitor')
  }
  if (kind === 'turnover') {
    return unlocks.includes('intel-turnover-analytics')
  }
  return unlocks.includes('stats-dashboard') || unlocks.includes('demand-analytics')
}
