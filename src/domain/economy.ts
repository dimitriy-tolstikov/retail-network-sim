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

/**
 * Extra demand factor per cash register beyond the first.
 * 1 register → ×1, 2 → ×1.25, 3 → ×1.5, …
 */
export const REGISTER_DEMAND_BONUS = 0.25
