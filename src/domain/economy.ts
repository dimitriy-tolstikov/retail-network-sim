import type { BusinessStage, MoneyCents } from './types'

/** Daily rent charged per store, by business stage (rubles × 100). */
export const DAILY_RENT_CENTS: Record<BusinessStage, MoneyCents> = {
  stall: 80_000, // 800 ₽/день
  shop: 800_000, // 8 000 ₽/день
  network: 800_000, // 8 000 ₽/день на точку
}

/** Cost to upgrade stall → shop. */
export const SHOP_UPGRADE_COST_CENTS: MoneyCents = 100_000_000 // 1 000 000 ₽

/** Cost to upgrade shop → network. */
export const NETWORK_UPGRADE_COST_CENTS: MoneyCents = 10_000_000_000 // 100 000 000 ₽

/** Cost to buy an additional cash register. */
export const CASH_REGISTER_COST_CENTS: MoneyCents = 20_000_000 // 200 000 ₽

/** Starting store cash for a new stall. */
export const STALL_STARTING_CASH_CENTS: MoneyCents = 10_000_000 // 100 000 ₽

/** Max stock units per warehouse at each business stage. */
export const WAREHOUSE_CAPACITY_UNITS: Record<BusinessStage, number> = {
  stall: 80,
  shop: 300,
  network: 300,
}

/** Daily warehouse storage fee (one charge per store), rubles × 100. */
export const DAILY_WAREHOUSE_STORAGE_CENTS: Record<BusinessStage, MoneyCents> = {
  stall: 15_000, // 150 ₽/день
  shop: 45_000, // 450 ₽/день
  network: 45_000,
}

/** Multiplier on the daily warehouse fee when total stock exceeds capacity. */
export const WAREHOUSE_STORAGE_OVER_CAPACITY_MULTIPLIER = 3

/** City map grid size (cells). */
export const CITY_MAP_WIDTH = 14
export const CITY_MAP_HEIGHT = 10

/** Cells within which rival stores affect demand and local market price. */
export const COMPETITOR_INFLUENCE_RADIUS = 4

/** One-time fee for placing on an empty cell (added to stage upgrade when applicable). */
export const GREENFIELD_STORE_COST_CENTS: MoneyCents = 5_000_000 // 50 000 ₽

/** Extra fee to open another store after the network stage is reached. */
export const NETWORK_EXTRA_STORE_COST_CENTS: MoneyCents = 35_000_000 // 350 000 ₽

/** Multiplier on rival estimated revenue for buy-out cost. */
export const ACQUIRE_COMPETITOR_PREMIUM_MULTIPLIER = 12

export const MAX_NETWORK_STORES = 6

/**
 * Extra demand factor per cash register beyond the first.
 * 1 register → ×1, 2 → ×1.25, 3 → ×1.5, …
 */
export const REGISTER_DEMAND_BONUS = 0.25
