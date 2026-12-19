import { adjustCompanyCash } from './companyCash'
import {
  DAILY_WAREHOUSE_STORAGE_CENTS,
  WAREHOUSE_CAPACITY_UNITS,
  WAREHOUSE_STORAGE_OVER_CAPACITY_MULTIPLIER,
} from './economy'
import { getStoreTotalStockUnits } from './inventory'
import { formatMoney } from './money'
import { type BusinessStage, type SimulationState, type StorageOperation } from './types'

export function getWarehouseCapacityUnits(stage: BusinessStage): number {
  return WAREHOUSE_CAPACITY_UNITS[stage]
}

export function warehouseStorageFeeCents(stage: BusinessStage, stockUnits: number): number {
  const base = DAILY_WAREHOUSE_STORAGE_CENTS[stage]
  const capacity = WAREHOUSE_CAPACITY_UNITS[stage]
  if (stockUnits > capacity) {
    return base * WAREHOUSE_STORAGE_OVER_CAPACITY_MULTIPLIER
  }
  return base
}

export interface ChargeDailyWarehouseStorageOptions {
  at: string
  idFactory: () => string
}

/**
 * Charges one daily warehouse fee per store. Fee multiplies when stock exceeds stage capacity.
 */
export function chargeDailyWarehouseStorage(
  state: SimulationState,
  options: ChargeDailyWarehouseStorageOptions,
): SimulationState {
  let next = state
  const capacity = getWarehouseCapacityUnits(state.stage)

  for (const store of state.stores) {
    const stockUnits = getStoreTotalStockUnits(store)
    const amountCents = warehouseStorageFeeCents(state.stage, stockUnits)
    const overCapacity = stockUnits > capacity
    const amountLabel = formatMoney(amountCents)

    next = adjustCompanyCash(
      next,
      -amountCents,
      `Недостаточно средств компании для оплаты хранения склада «${store.name}» (${amountLabel})`,
    )

    const operation: StorageOperation = {
      id: options.idFactory(),
      type: 'storage',
      storeId: store.id,
      createdAt: options.at,
      amountCents,
      overCapacity,
      stockUnits,
      capacityUnits: capacity,
      description: overCapacity
        ? `Хранение склада (переполнение: ${stockUnits}/${capacity} шт.)`
        : `Хранение склада (${stockUnits}/${capacity} шт.)`,
    }

    next = {
      ...next,
      operations: [...next.operations, operation],
    }
  }

  return next
}
