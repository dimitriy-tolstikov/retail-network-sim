import { AUTOMATION_UNLOCKS, type AutomationUnlockId } from './automationUnlockCatalog'
import {
  CASH_REGISTER_COST_CENTS,
  COLLECTOR_ASSET_SELL_RATE,
  CREDIT_LIMIT_BASE_CENTS,
  DEBT_DAILY_INTEREST_RATE,
  NETWORK_UPGRADE_COST_CENTS,
  SHOP_UPGRADE_COST_CENTS,
  STORE_COLLATERAL_VALUE_CENTS,
  VOLUNTARY_ASSET_SELL_RATE,
} from './economy'
import { formatMoney } from './money'
import { NETWORK_EXTRA_PRODUCTS, SHOP_EXTRA_PRODUCTS } from './stages'
import {
  DomainError,
  type AssetKind,
  type AssetSaleOperation,
  type BusinessStage,
  type SimulationState,
} from './types'

export function getDebtCents(state: SimulationState): number {
  return Math.max(0, state.debtCents ?? 0)
}

export interface SellableAsset {
  kind: Exclude<AssetKind, 'stage'>
  label: string
  grossValueCents: number
  voluntaryValueCents: number
  collectorValueCents: number
  unlockId?: AutomationUnlockId
}

function unlockDef(id: AutomationUnlockId) {
  return AUTOMATION_UNLOCKS.find((def) => def.id === id)
}

export function getSellableAssets(state: SimulationState): SellableAsset[] {
  const assets: SellableAsset[] = []
  if (state.cashRegisters > 1) {
    assets.push({
      kind: 'register',
      label: 'Лишняя касса',
      grossValueCents: CASH_REGISTER_COST_CENTS,
      voluntaryValueCents: Math.round(CASH_REGISTER_COST_CENTS * VOLUNTARY_ASSET_SELL_RATE),
      collectorValueCents: Math.round(CASH_REGISTER_COST_CENTS * COLLECTOR_ASSET_SELL_RATE),
    })
  }
  for (const id of state.automationUnlocks) {
    const def = unlockDef(id)
    if (!def || !def.purchasable || def.costCents <= 0) continue
    assets.push({
      kind: 'unlock',
      label: def.title,
      grossValueCents: def.costCents,
      voluntaryValueCents: Math.round(def.costCents * VOLUNTARY_ASSET_SELL_RATE),
      collectorValueCents: Math.round(def.costCents * COLLECTOR_ASSET_SELL_RATE),
      unlockId: id,
    })
  }
  if (state.stores.length > 1) {
    assets.push({
      kind: 'store',
      label: 'Лишняя точка сети',
      grossValueCents: STORE_COLLATERAL_VALUE_CENTS,
      voluntaryValueCents: Math.round(STORE_COLLATERAL_VALUE_CENTS * VOLUNTARY_ASSET_SELL_RATE),
      collectorValueCents: Math.round(STORE_COLLATERAL_VALUE_CENTS * COLLECTOR_ASSET_SELL_RATE),
    })
  }
  return assets
}

/** Credit limit: stage base plus 50% of sellable collateral value. */
export function getCreditLimitCents(state: SimulationState): number {
  const collateral = getSellableAssets(state).reduce((sum, a) => sum + a.grossValueCents, 0)
  return CREDIT_LIMIT_BASE_CENTS[state.stage] + Math.round(collateral * 0.5)
}

function primaryStoreId(state: SimulationState): string {
  const id = state.stores[0]?.id
  if (!id) throw new DomainError('STORE_NOT_FOUND', 'Нет магазина для операции с долгом')
  return id
}

export interface TakeCreditOptions {
  amountCents: number
  at: string
  operationId: string
}

export function takeCredit(state: SimulationState, options: TakeCreditOptions): SimulationState {
  if (!Number.isInteger(options.amountCents) || options.amountCents <= 0) {
    throw new DomainError('INVALID_AMOUNT', 'Сумма кредита должна быть положительной')
  }
  const debt = getDebtCents(state)
  const limit = getCreditLimitCents(state)
  if (debt + options.amountCents > limit) {
    throw new DomainError(
      'INSUFFICIENT_CASH',
      `Превышен кредитный лимит: доступно ${formatMoney(Math.max(0, limit - debt))}, каждый день начисляется ${Math.round(DEBT_DAILY_INTEREST_RATE * 100)}% на долг`,
    )
  }
  return {
    ...state,
    companyCashCents: state.companyCashCents + options.amountCents,
    debtCents: debt + options.amountCents,
    operations: [
      ...state.operations,
      {
        id: options.operationId,
        type: 'credit' as const,
        storeId: primaryStoreId(state),
        createdAt: options.at,
        amountCents: options.amountCents,
        description: `Кредит ${formatMoney(options.amountCents)} под ${Math.round(DEBT_DAILY_INTEREST_RATE * 100)}%/день`,
      },
    ],
  }
}

export interface RepayDebtOptions {
  at: string
  operationId: string
  amountCents?: number
}

/** Repay as much debt as cash allows (or a requested amount). No-op amount 0 still recorded? No: throws. */
export function repayDebt(state: SimulationState, options: RepayDebtOptions): SimulationState {
  const debt = getDebtCents(state)
  const requested = options.amountCents ?? debt
  const amount = Math.min(debt, Math.max(0, state.companyCashCents), requested)
  if (amount <= 0) {
    throw new DomainError('INVALID_AMOUNT', 'Нечем погасить долг: касса пуста или долга нет')
  }
  const nextDebt = debt - amount
  return {
    ...state,
    companyCashCents: state.companyCashCents - amount,
    debtCents: nextDebt,
    debtOverdueDays: nextDebt === 0 ? 0 : (state.debtOverdueDays ?? 0),
    operations: [
      ...state.operations,
      {
        id: options.operationId,
        type: 'debt_repay' as const,
        storeId: primaryStoreId(state),
        createdAt: options.at,
        amountCents: amount,
        description: `Погашение долга: ${formatMoney(amount)}`,
      },
    ],
  }
}

/** Automatic repayment used by the daily simulation; silently does nothing when impossible. */
export function tryRepayDebt(
  state: SimulationState,
  options: { at: string; idFactory: () => string },
): SimulationState {
  if (getDebtCents(state) <= 0 || state.companyCashCents <= 0) return state
  try {
    return repayDebt(state, { at: options.at, operationId: options.idFactory() })
  } catch {
    return state
  }
}

export interface PayMandatoryResult {
  state: SimulationState
  paidCents: number
  unpaidCents: number
}

/**
 * Pays a mandatory daily expense (rent/storage) from cash; the shortfall
 * becomes debt instead of rolling back the day. Cash never goes negative.
 */
export function payMandatoryExpense(
  state: SimulationState,
  amountCents: number,
): PayMandatoryResult {
  const paidCents = Math.min(Math.max(0, state.companyCashCents), amountCents)
  const unpaidCents = amountCents - paidCents
  return {
    state: {
      ...state,
      companyCashCents: state.companyCashCents - paidCents,
      debtCents: getDebtCents(state) + unpaidCents,
    },
    paidCents,
    unpaidCents,
  }
}

/** Accrues one day of interest on outstanding debt. */
export function applyDebtInterest(state: SimulationState): SimulationState {
  const debt = getDebtCents(state)
  if (debt <= 0) return state
  return { ...state, debtCents: Math.round(debt * (1 + DEBT_DAILY_INTEREST_RATE)) }
}

function removeStageExtras(state: SimulationState, stage: BusinessStage): SimulationState {
  const extras = stage === 'network' ? NETWORK_EXTRA_PRODUCTS : SHOP_EXTRA_PRODUCTS
  const gone = new Set(extras.map((p) => p.id))
  const adaptation = { ...state.adaptation }
  const multipliers = { ...adaptation.demandMultipliers }
  const baseline = { ...adaptation.baselineDemand }
  const market = { ...(adaptation.marketPriceCents ?? {}) }
  for (const id of gone) {
    delete multipliers[id]
    delete baseline[id]
    delete market[id]
  }
  return {
    ...state,
    stage,
    catalog: state.catalog.filter((p) => !gone.has(p.id)),
    adaptation: {
      ...adaptation,
      demandMultipliers: multipliers,
      baselineDemand: baseline,
      marketPriceCents: market,
    },
    stores: state.stores.map((s) => ({
      ...s,
      stockLots: s.stockLots.filter((lot) => !gone.has(lot.productId)),
    })),
    pendingOrders: state.pendingOrders.filter((o) => !gone.has(o.productId)),
    purchasedPlacement: null,
  }
}

function applyAssetRemoval(state: SimulationState, asset: SellableAsset): SimulationState {
  switch (asset.kind) {
    case 'register':
      return { ...state, cashRegisters: Math.max(1, state.cashRegisters - 1) }
    case 'unlock':
      return {
        ...state,
        automationUnlocks: state.automationUnlocks.filter((id) => id !== asset.unlockId),
      }
    case 'store': {
      const last = state.stores[state.stores.length - 1]!
      return {
        ...state,
        stores: state.stores.slice(0, -1),
        pendingOrders: state.pendingOrders.filter((o) => o.storeId !== last.id),
      }
    }
  }
}

export interface SellAssetOptions {
  kind: Exclude<AssetKind, 'stage'>
  at: string
  operationId: string
}

/** Voluntary sale at 70% of gross value; proceeds land on company cash. */
export function sellAsset(state: SimulationState, options: SellAssetOptions): SimulationState {
  const asset = getSellableAssets(state).find((a) => a.kind === options.kind)
  if (!asset) {
    throw new DomainError(
      'INVALID_AMOUNT',
      options.kind === 'register'
        ? 'Нельзя продать единственную кассу'
        : options.kind === 'store'
          ? 'Нельзя продать единственную точку'
          : 'Нет проданных апгрейдов автоматизации',
    )
  }
  const removed = applyAssetRemoval(state, asset)
  const op: AssetSaleOperation = {
    id: options.operationId,
    type: 'asset_sale',
    storeId: primaryStoreId(state),
    createdAt: options.at,
    amountCents: asset.voluntaryValueCents,
    assetKind: asset.kind,
    cashReceivedCents: asset.voluntaryValueCents,
    description: `Продажа: ${asset.label} за ${formatMoney(asset.voluntaryValueCents)} (70% стоимости)`,
  }
  return {
    ...removed,
    companyCashCents: removed.companyCashCents + asset.voluntaryValueCents,
    operations: [...removed.operations, op],
  }
}

export interface SeizeCollateralResult {
  state: SimulationState
  seized: boolean
  description: string | null
}

/**
 * Collectors seize one asset at 40% of gross value and credit it against debt.
 * Priority: extra register → priciest unlock → extra store → stage downgrade
 * (the point itself is taken back to the previous stage).
 */
export function seizeCollateral(
  state: SimulationState,
  options: { at: string; operationId: string },
): SeizeCollateralResult {
  const debt = getDebtCents(state)
  if (debt <= 0) return { state, seized: false, description: null }

  const assets = getSellableAssets(state)
  const register = assets.find((a) => a.kind === 'register')
  const unlock = assets
    .filter((a) => a.kind === 'unlock')
    .sort((a, b) => b.grossValueCents - a.grossValueCents)[0]
  const store = assets.find((a) => a.kind === 'store')
  const asset = register ?? unlock ?? store

  if (asset) {
    const applied = Math.min(debt, asset.collectorValueCents)
    const removed = applyAssetRemoval(state, asset)
    const op: AssetSaleOperation = {
      id: options.operationId,
      type: 'asset_sale',
      storeId: primaryStoreId(state),
      createdAt: options.at,
      amountCents: applied,
      assetKind: asset.kind,
      cashReceivedCents: 0,
      appliedToDebtCents: applied,
      description: `Коллекторы изъяли: ${asset.label} (зачтено в долг ${formatMoney(applied)}, 40% стоимости)`,
    }
    return {
      state: {
        ...removed,
        debtCents: debt - applied,
        debtOverdueDays: 0,
        operations: [...removed.operations, op],
      },
      seized: true,
      description: op.description,
    }
  }

  if (state.stage !== 'stall') {
    const toStage: BusinessStage = state.stage === 'network' ? 'shop' : 'stall'
    const gross = state.stage === 'network' ? NETWORK_UPGRADE_COST_CENTS : SHOP_UPGRADE_COST_CENTS
    const applied = Math.min(debt, Math.round(gross * COLLECTOR_ASSET_SELL_RATE))
    const downgraded = removeStageExtras(state, toStage)
    const op: AssetSaleOperation = {
      id: options.operationId,
      type: 'asset_sale',
      storeId: primaryStoreId(state),
      createdAt: options.at,
      amountCents: applied,
      assetKind: 'stage',
      cashReceivedCents: 0,
      appliedToDebtCents: applied,
      description: `Коллекторы забрали точку: этап понижен до «${toStage}» (зачтено в долг ${formatMoney(applied)}, 40% стоимости перехода)`,
    }
    return {
      state: {
        ...downgraded,
        debtCents: debt - applied,
        debtOverdueDays: 0,
        operations: [...downgraded.operations, op],
      },
      seized: true,
      description: op.description,
    }
  }

  return { state, seized: false, description: null }
}
