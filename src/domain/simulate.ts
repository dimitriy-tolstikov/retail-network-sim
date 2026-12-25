import { applyDailyInflation } from './inflation'
import { getStoreStockQuantity, runAutomation } from './automation'
import { recordDailySales } from './automationSalesStats'
import { ensureCityMap, simulateCompetitorEconomyDay } from './cityMap'
import { getDailyDemandForStore, updateAdaptationAfterSales, type ProductSales } from './demand'
import { applySale } from './operations'
import { deliverPendingOrders } from './orders'
import { pruneOperations } from './operationHistory'
import { expirePerishableStock } from './inventory'
import { chargeDailyRent } from './rent'
import { applyDebtInterest, getDebtCents, seizeCollateral, tryRepayDebt } from './debt'
import { DEBT_COLLECTOR_OVERDUE_DAYS } from './economy'
import { formatMoney } from './money'
import { chargeDailyWarehouseStorage } from './warehouse'
import { DomainError, type SimulationState } from './types'

export interface SimulateDaysOptions {
  days: number
  idFactory: () => string
  /** Base ISO timestamp; day index is appended for stable ordering within the batch. */
  nowIso?: string
}

/**
 * Simulate N days of deliveries → demand sales → rent → automation orders.
 *
 * Per day:
 * 1. Deliver pending orders due today (stock arrives; cash already paid).
 * 2. Write off expired perishable lots.
 * 3. For each store × catalog product: sell min(demand, stock) via applySale (FIFO).
 * 4. Charge daily rent and warehouse storage per store.
 * 5. Adapt demand multipliers from that day's sales (baseline is per store).
 * 6. runAutomation: place delayed orders for the next day when stock is low.
 * 7. day += 1
 *
 * Adaptation is applied after every day, so the result does not depend on how
 * many days are simulated in one batch and it only affects later days.
 */
export function simulateDays(
  state: SimulationState,
  options: SimulateDaysOptions,
): SimulationState {
  if (!Number.isInteger(options.days) || options.days <= 0) {
    throw new DomainError('INVALID_QUANTITY', 'Число дней должно быть целым положительным числом')
  }

  const baseIso = options.nowIso ?? new Date().toISOString()
  let next: SimulationState = { ...ensureCityMap(state), lastRunNotice: null }

  for (let dayOffset = 0; dayOffset < options.days; dayOffset += 1) {
    const at = dayTimestamp(baseIso, dayOffset)
    // Snapshot before the day: if a daily expense cannot be paid, only this
    // day is rolled back and all completed days are kept.
    const dayStart = next

    try {
      // One aggregated row per catalog SKU for the day: sales, expected
      // demand and stock at day start, summed over all stores.
      const dayTotals = new Map<string, { quantity: number; demand: number; stock: number }>()
      for (const product of next.catalog) {
        dayTotals.set(product.id, { quantity: 0, demand: 0, stock: 0 })
      }

      next = applyDebtInterest(next)
      next = deliverPendingOrders(next, { at, idFactory: options.idFactory })
      next = expirePerishableStock(next, { at, idFactory: options.idFactory })
      next = simulateCompetitorEconomyDay(next)

      let dayRevenueCents = 0
      let dayUnitsSold = 0

      for (const store of next.stores) {
        for (const product of next.catalog) {
          const totals = dayTotals.get(product.id)!
          const demand = getDailyDemandForStore(next, store.id, product.id)
          const currentStore = next.stores.find((item) => item.id === store.id)!
          const available = getStoreStockQuantity(currentStore, product.id)
          totals.demand += demand
          totals.stock += available

          if (demand <= 0) continue
          const quantity = Math.min(demand, available)
          if (quantity <= 0) continue

          const beforeOps = next.operations.length
          next = applySale(next, {
            storeId: store.id,
            productId: product.id,
            quantity,
            at,
            operationId: options.idFactory(),
          })
          const newSale = next.operations.slice(beforeOps).find((op) => op.type === 'sale')
          if (newSale && newSale.type === 'sale') {
            dayRevenueCents += newSale.totalRevenueCents
            dayUnitsSold += quantity
          }
          totals.quantity += quantity
        }
      }

      const daySales: ProductSales[] = next.catalog.map((product) => {
        const totals = dayTotals.get(product.id)!
        return {
          productId: product.id,
          quantity: totals.quantity,
          demand: totals.demand,
          stock: totals.stock,
        }
      })

      // Adapt after the day's sales, before the next day computes demand.
      next = updateAdaptationAfterSales(next, daySales)

      const history = [
        ...(next.dailyRevenueHistory ?? []),
        { day: next.day, revenueCents: dayRevenueCents, unitsSold: dayUnitsSold },
      ]
      next = {
        ...next,
        dailyRevenueHistory: history.length > 60 ? history.slice(-60) : history,
      }

      next = recordDailySales(next, daySales)
      // Today's sales first cover yesterday's debt, then today's mandatory costs.
      next = tryRepayDebt(next, { at, idFactory: options.idFactory })
      next = chargeDailyRent(next, { at, idFactory: options.idFactory })
      next = chargeDailyWarehouseStorage(next, { at, idFactory: options.idFactory })

      // Debt bookkeeping: overdue counter, collectors, user-facing notice.
      // The day always advances — debt is settled by credit, sales or asset sales.
      let debtMessage: string | null = null
      if (getDebtCents(next) > 0) {
        const overdue = (next.debtOverdueDays ?? 0) + 1
        next = { ...next, debtOverdueDays: overdue }
        if (overdue >= DEBT_COLLECTOR_OVERDUE_DAYS) {
          const seized = seizeCollateral(next, {
            at,
            operationId: options.idFactory(),
          })
          next = seized.state
          if (seized.seized) {
            debtMessage = `${seized.description}. Остаток долга: ${formatMoney(getDebtCents(next))}`
          }
        }
        debtMessage ??=
          `Не хватило денег на обязательные платежи: долг ${formatMoney(getDebtCents(next))} ` +
          `(${overdue}/${DEBT_COLLECTOR_OVERDUE_DAYS} дн. до изъятия обеспечения коллекторами). ` +
          'Возьмите кредит, продайте актив или начните заново; продажи продолжаются.'
        next = {
          ...next,
          lastRunNotice: { day: next.day, code: 'INSUFFICIENT_CASH', message: debtMessage },
        }
      } else {
        next = { ...next, debtOverdueDays: 0 }
      }
      next = runAutomation(next, { at, idFactory: options.idFactory })
      next = applyDailyInflation(next)
      next = { ...next, day: next.day + 1 }
    } catch (caught) {
      if (caught instanceof DomainError && caught.code === 'INSUFFICIENT_CASH') {
        next = {
          ...dayStart,
          lastRunNotice: {
            day: dayStart.day,
            code: caught.code,
            message: caught.message,
          },
        }
        break
      }
      throw caught
    }
  }

  return pruneOperations(next)
}

/** Drops the notice left by an interrupted simulation run. */
export function clearSimulationNotice(state: SimulationState): SimulationState {
  if (state.lastRunNotice == null) {
    return state
  }
  return { ...state, lastRunNotice: null }
}

function dayTimestamp(baseIso: string, dayOffset: number): string {
  const date = new Date(baseIso)
  if (Number.isNaN(date.getTime())) {
    return `${baseIso}+day-${dayOffset}`
  }
  date.setUTCDate(date.getUTCDate() + dayOffset)
  return date.toISOString()
}
