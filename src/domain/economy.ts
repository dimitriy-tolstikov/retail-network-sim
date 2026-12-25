import type { BusinessStage, MoneyCents } from './types'

/** Daily rent charged per store, by business stage (rubles × 100). */
export const DAILY_RENT_CENTS: Record<BusinessStage, MoneyCents> = {
  stall: 30_000, // 300 ₽/день
  shop: 200_000, // 2 000 ₽/день
  network: 200_000, // 2 000 ₽/день на точку
}

/** Cost to upgrade stall → shop. */
export const SHOP_UPGRADE_COST_CENTS: MoneyCents = 4_500_000 // 45 000 ₽

/** Cost to upgrade shop → network. */
export const NETWORK_UPGRADE_COST_CENTS: MoneyCents = 30_000_000 // 300 000 ₽

/** Cost to buy an additional cash register. */
export const CASH_REGISTER_COST_CENTS: MoneyCents = 2_000_000 // 20 000 ₽

/** Starting store cash for a new stall. */
export const STALL_STARTING_CASH_CENTS: MoneyCents = 2_500_000 // 25 000 ₽

/** Max stock units per warehouse at each business stage. */
export const WAREHOUSE_CAPACITY_UNITS: Record<BusinessStage, number> = {
  stall: 120,
  shop: 450,
  network: 450,
}

/** Daily warehouse storage fee (one charge per store), rubles × 100. */
export const DAILY_WAREHOUSE_STORAGE_CENTS: Record<BusinessStage, MoneyCents> = {
  stall: 5_000, // 50 ₽/день
  shop: 20_000, // 200 ₽/день
  network: 20_000,
}

/** Multiplier on the daily warehouse fee when total stock exceeds capacity. */
export const WAREHOUSE_STORAGE_OVER_CAPACITY_MULTIPLIER = 3

/** City map grid size (cells). */
export const CITY_MAP_WIDTH = 24
export const CITY_MAP_HEIGHT = 16

/** Cells within which rival stores affect demand and local market price. */
export const COMPETITOR_INFLUENCE_RADIUS = 4

/** One-time fee for placing on an empty cell (added to stage upgrade when applicable). */
export const GREENFIELD_STORE_COST_CENTS: MoneyCents = 2_000_000 // 20 000 ₽

/** Extra fee to open another store after the network stage is reached. */
export const NETWORK_EXTRA_STORE_COST_CENTS: MoneyCents = 8_000_000 // 80 000 ₽

/** Multiplier on rival estimated revenue for buy-out cost. */
export const ACQUIRE_COMPETITOR_PREMIUM_MULTIPLIER = 12

export const MAX_NETWORK_STORES = 6

/**
 * Extra demand factor per cash register beyond the first.
 * 1 register → ×1, 2 → ×1.25, 3 → ×1.5, …
 */
export const REGISTER_DEMAND_BONUS = 0.35

/** Daily interest on outstanding debt (credit and unpaid rent/storage). */
export const DEBT_DAILY_INTEREST_RATE = 0.01

/** Days of overdue debt before collectors seize collateral. */
export const DEBT_COLLECTOR_OVERDUE_DAYS = 7

/** Share of gross value received on a voluntary asset sale. */
export const VOLUNTARY_ASSET_SELL_RATE = 0.7

/** Share of gross value collectors credit against debt on a seizure. */
export const COLLECTOR_ASSET_SELL_RATE = 0.4

/** Gross collateral value of one extra store beyond the first. */
export const STORE_COLLATERAL_VALUE_CENTS: MoneyCents = 10_000_000 // 100 000 ₽

/** Base credit limit per stage (before collateral top-up). */
export const CREDIT_LIMIT_BASE_CENTS: Record<BusinessStage, MoneyCents> = {
  stall: 15_000_000, // 150 000 ₽
  shop: 50_000_000, // 500 000 ₽
  network: 150_000_000, // 1 500 000 ₽
}
