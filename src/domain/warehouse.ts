import { payMandatoryExpense } from './debt'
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

    const paid = payMandatoryExpense(next, amountCents)
    next = paid.state

    const operation: StorageOperation = {
      id: options.idFactory(),
      type: 'storage',
      storeId: store.id,
      createdAt: options.at,
      amountCents,
      ...(paid.unpaidCents > 0 ? { unpaidCents: paid.unpaidCents } : {}),
      overCapacity,
      stockUnits,
      capacityUnits: capacity,
      description: `${
        overCapacity
          ? `Хранение склада (переполнение: ${stockUnits}/${capacity} шт.)`
          : `Хранение склада (${stockUnits}/${capacity} шт.)`
      }${paid.unpaidCents > 0 ? `, в долг ${amountLabel}` : ''}`,
    }

    next = {
      ...next,
      operations: [...next.operations, operation],
    }
  }

  return next
}
