import { adjustCompanyCash } from './companyCash'
import {
  canPurchaseUnlock,
  getUnlockCostCents,
  getUnlockDef,
  isUnlockGranted,
  listUnlockStatuses,
  type AutomationUnlockId,
} from './automationUnlockCatalog'
import { DomainError, type AutomationUnlockOperation, type SimulationState } from './types'

export { type AutomationUnlockId } from './automationUnlockCatalog'

const SLOT_UNLOCKS: { id: AutomationUnlockId; slots: number }[] = [
  { id: 'onec-core', slots: 3 },
  { id: 'mem-rules-5', slots: 5 },
  { id: 'mem-rules-10', slots: 10 },
  { id: 'mem-rules-20', slots: 20 },
]

export function hasAutomationUnlock(state: SimulationState, id: AutomationUnlockId): boolean {
  return isUnlockGranted(state, id)
}

export function getMaxAutomationRuleSlots(state: SimulationState): number {
  let max = 0
  for (const entry of SLOT_UNLOCKS) {
    if (isUnlockGranted(state, entry.id)) {
      max = Math.max(max, entry.slots)
    }
  }
  return max
}

export interface BuyAutomationUnlockOptions {
  at: string
  operationId: string
}

export function buyAutomationUnlock(
  state: SimulationState,
  id: AutomationUnlockId,
  options: BuyAutomationUnlockOptions,
): SimulationState {
  const def = getUnlockDef(id)
  if (!def || !def.purchasable) {
    throw new DomainError('AUTOMATION_UNLOCK_NOT_AVAILABLE', 'Этот модуль нельзя купить')
  }

  if (!canPurchaseUnlock(state, id)) {
    const reason =
      listUnlockStatuses(state).find((item) => item.id === id)?.blockedReason ??
      'Модуль автоматизации недоступен для покупки'
    throw new DomainError('AUTOMATION_UNLOCK_NOT_AVAILABLE', reason)
  }

  const primary = state.stores[0]
  if (!primary) {
    throw new DomainError('STORE_NOT_FOUND', 'Нет магазина для покупки модуля')
  }

  const cost = getUnlockCostCents(state, id)
  let next = adjustCompanyCash(
    state,
    -cost,
    'Недостаточно средств компании для покупки модуля автоматизации',
  )

  const op: AutomationUnlockOperation = {
    id: options.operationId,
    type: 'automation_unlock',
    storeId: primary.id,
    createdAt: options.at,
    unlockId: id,
    amountCents: cost,
    description: `Покупка модуля: ${def.title}`,
  }

  return {
    ...next,
    automationUnlocks: [...next.automationUnlocks, id],
    operations: [...next.operations, op],
  }
}
