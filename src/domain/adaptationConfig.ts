import { NETWORK_UPGRADE_COST_CENTS, SHOP_UPGRADE_COST_CENTS } from './economy'
import {
  DomainError,
  type AdaptationEconomy,
  type AdaptationState,
  type BusinessStage,
  type Product,
  type ProductId,
  type SimulationState,
} from './types'

function baseUpgradeCostCents(from: BusinessStage): number | null {
  if (from === 'stall') return SHOP_UPGRADE_COST_CENTS
  if (from === 'shop') return NETWORK_UPGRADE_COST_CENTS
  return null
}

export const DEFAULT_ADAPTATION_ECONOMY: AdaptationEconomy = {
  salesTaxRate: 0,
  supplyDutyRate: 0,
  demandSensitivity: 1,
  stageProgressFactor: 1,
}

const MULTIPLIER_MIN = 0.5
const MULTIPLIER_MAX = 2

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function clampEconomy(patch: Partial<AdaptationEconomy>): AdaptationEconomy {
  return {
    salesTaxRate: clamp(patch.salesTaxRate ?? DEFAULT_ADAPTATION_ECONOMY.salesTaxRate, 0, 0.5),
    supplyDutyRate: clamp(
      patch.supplyDutyRate ?? DEFAULT_ADAPTATION_ECONOMY.supplyDutyRate,
      0,
      0.5,
    ),
    demandSensitivity: clamp(
      patch.demandSensitivity ?? DEFAULT_ADAPTATION_ECONOMY.demandSensitivity,
      0.25,
      3,
    ),
    stageProgressFactor: clamp(
      patch.stageProgressFactor ?? DEFAULT_ADAPTATION_ECONOMY.stageProgressFactor,
      0.25,
      4,
    ),
  }
}

export function resolveAdaptationEconomy(adaptation: AdaptationState): AdaptationEconomy {
  return clampEconomy(adaptation.economy ?? {})
}

export function normalizeAdaptationEconomy(raw: unknown): AdaptationEconomy {
  if (typeof raw !== 'object' || raw === null) {
    return { ...DEFAULT_ADAPTATION_ECONOMY }
  }
  const record = raw as Record<string, unknown>
  return clampEconomy({
    salesTaxRate: typeof record.salesTaxRate === 'number' ? record.salesTaxRate : undefined,
    supplyDutyRate: typeof record.supplyDutyRate === 'number' ? record.supplyDutyRate : undefined,
    demandSensitivity:
      typeof record.demandSensitivity === 'number' ? record.demandSensitivity : undefined,
    stageProgressFactor:
      typeof record.stageProgressFactor === 'number' ? record.stageProgressFactor : undefined,
  })
}

export function netSaleRevenueCents(grossCents: number, economy: AdaptationEconomy): number {
  const tax = Math.round(grossCents * economy.salesTaxRate)
  return grossCents - tax
}

export function landedUnitCostCents(baseCostCents: number, economy: AdaptationEconomy): number {
  return Math.round(baseCostCents * (1 + economy.supplyDutyRate))
}

export function getProductUnitOrderCostCents(state: SimulationState, product: Product): number {
  return landedUnitCostCents(product.costCents, resolveAdaptationEconomy(state.adaptation))
}

export function getEffectiveUpgradeCostCents(
  state: SimulationState,
  from: BusinessStage,
): number | null {
  const base = baseUpgradeCostCents(from)
  if (base === null) return null
  const economy = resolveAdaptationEconomy(state.adaptation)
  return Math.max(1, Math.round(base * economy.stageProgressFactor))
}

export function setAdaptationEconomy(
  state: SimulationState,
  patch: Partial<AdaptationEconomy>,
): SimulationState {
  const economy = clampEconomy({ ...resolveAdaptationEconomy(state.adaptation), ...patch })
  return {
    ...state,
    adaptation: {
      ...state.adaptation,
      economy,
    },
  }
}

export function setProductDemandParams(
  state: SimulationState,
  productId: ProductId,
  params: { baselineDemand?: number; demandMultiplier?: number },
): SimulationState {
  if (!state.catalog.some((item) => item.id === productId)) {
    throw new DomainError('PRODUCT_NOT_FOUND', `Товар ${productId} не найден`)
  }

  const baselineDemand = { ...state.adaptation.baselineDemand }
  const demandMultipliers = { ...state.adaptation.demandMultipliers }

  if (params.baselineDemand !== undefined) {
    if (!Number.isFinite(params.baselineDemand) || params.baselineDemand < 0) {
      throw new DomainError('INVALID_QUANTITY', 'Базовый спрос должен быть неотрицательным числом')
    }
    baselineDemand[productId] = Math.round(params.baselineDemand)
  }

  if (params.demandMultiplier !== undefined) {
    if (!Number.isFinite(params.demandMultiplier)) {
      throw new DomainError('INVALID_QUANTITY', 'Множитель спроса должен быть числом')
    }
    demandMultipliers[productId] = clamp(params.demandMultiplier, MULTIPLIER_MIN, MULTIPLIER_MAX)
  }

  return {
    ...state,
    adaptation: {
      ...state.adaptation,
      baselineDemand,
      demandMultipliers,
    },
  }
}

export function updateCatalogProduct(
  state: SimulationState,
  productId: ProductId,
  patch: { costCents?: number; priceCents?: number; name?: string },
): SimulationState {
  const index = state.catalog.findIndex((item) => item.id === productId)
  if (index < 0) {
    throw new DomainError('PRODUCT_NOT_FOUND', `Товар ${productId} не найден`)
  }

  const current = state.catalog[index]!
  if (patch.costCents !== undefined) {
    if (!Number.isInteger(patch.costCents) || patch.costCents <= 0) {
      throw new DomainError(
        'INVALID_AMOUNT',
        'Себестоимость должна быть целым положительным числом',
      )
    }
  }
  if (patch.priceCents !== undefined) {
    if (!Number.isInteger(patch.priceCents) || patch.priceCents <= 0) {
      throw new DomainError('INVALID_AMOUNT', 'Цена должна быть целым положительным числом')
    }
  }

  const nextProduct: Product = {
    ...current,
    ...patch,
  }

  if (nextProduct.priceCents < nextProduct.costCents) {
    throw new DomainError('INVALID_AMOUNT', 'Цена не может быть ниже себестоимости')
  }

  const catalog = state.catalog.map((item, i) => (i === index ? nextProduct : item))
  return { ...state, catalog }
}
