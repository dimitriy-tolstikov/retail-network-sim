import { resolveAdaptationEconomy } from './adaptationConfig'
import { adjustCompanyCash } from './companyCash'
import { marketPriceCentsFromCost } from './pricing'
import { DomainError, type Product, type SimulationState } from './types'

export { priceCentsForTargetMargin, marketPriceCentsFromCost } from './pricing'

function inflateCatalogProduct(product: Product, factor: number): Product {
  const costCents = Math.max(1, Math.round(product.costCents * factor))
  const priceCents = Math.max(costCents, Math.round(product.priceCents * factor))
  return { ...product, costCents, priceCents }
}

/** Applies one day of inflation to catalog purchase and our tag prices (integer cents). */
export function applyDailyInflation(state: SimulationState): SimulationState {
  const economy = resolveAdaptationEconomy(state.adaptation)
  if (economy.dailyInflationRate <= 0) {
    return state
  }

  const factor = 1 + economy.dailyInflationRate
  const catalog = state.catalog.map((product) => inflateCatalogProduct(product, factor))

  const marketPriceCents = { ...(state.adaptation.marketPriceCents ?? {}) }
  for (const product of catalog) {
    const previous =
      marketPriceCents[product.id] ??
      marketPriceCentsFromCost(
        state.catalog.find((item) => item.id === product.id)?.costCents ?? product.costCents,
        economy.targetMarginRate,
      )
    const inflated = Math.max(1, Math.round(previous * factor))
    const floor = marketPriceCentsFromCost(product.costCents, economy.targetMarginRate)
    marketPriceCents[product.id] = Math.max(inflated, floor)
  }

  return {
    ...state,
    catalog,
    adaptation: {
      ...state.adaptation,
      marketPriceCents,
    },
  }
}

/**
 * Sets competitor (market) shelf prices from cost and the adaptation margin reference.
 * Does not change our tag prices in the catalog.
 */
export function syncMarketPricesFromTargetMargin(state: SimulationState): SimulationState {
  const economy = resolveAdaptationEconomy(state.adaptation)
  const marketPriceCents = { ...(state.adaptation.marketPriceCents ?? {}) }

  for (const product of state.catalog) {
    marketPriceCents[product.id] = marketPriceCentsFromCost(
      product.costCents,
      economy.targetMarginRate,
    )
  }

  return {
    ...state,
    adaptation: {
      ...state.adaptation,
      marketPriceCents,
    },
  }
}

/** @deprecated Use syncMarketPricesFromTargetMargin — kept for older imports. */
export function repriceCatalogToTargetMargin(state: SimulationState): SimulationState {
  return syncMarketPricesFromTargetMargin(state)
}

/**
 * Debug helper: credit company cash without affecting owner withdrawals.
 * The grant is recorded in the cash ledger as an explicit manual adjustment so
 * reconciliation stays honest instead of silently breaking. Legacy states
 * without a ledger stay unverifiable.
 */
export function grantDebugCompanyCash(
  state: SimulationState,
  amountCents: number,
): SimulationState {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new DomainError(
      'INVALID_AMOUNT',
      'Сумма чит-кода должна быть целым положительным числом копеек',
    )
  }
  const credited = adjustCompanyCash(state, amountCents)
  const ledger = credited.cashLedger
  if (!ledger) return credited

  return {
    ...credited,
    cashLedger: {
      ...ledger,
      company: {
        ...ledger.company,
        manualAdjustmentCents: (ledger.company.manualAdjustmentCents ?? 0) + amountCents,
      },
    },
  }
}
