import { STAGE_ORDER } from './stages'
import type { BusinessStage, SimulationState } from './types'

export type AutomationUnlockId =
  | 'onec-core'
  | 'mem-rules-5'
  | 'mem-rules-10'
  | 'mem-rules-20'
  | 'act-fill-to'
  | 'cond-pending'
  | 'scope-stall-five'
  | 'cond-days-cover'
  | 'demand-analytics'
  | 'scope-full-catalog'
  | 'tier-abc'
  | 'budget-daily'
  | 'scope-per-store'
  | 'adapt-boost'
  | 'cond-threshold'
  | 'act-fixed-qty'
  | 'scope-pick-one'
  | 'intel-price-monitor'
  | 'intel-turnover-analytics'
  | 'stats-dashboard'

const BUNDLED_WITH_ONEC: ReadonlySet<AutomationUnlockId> = new Set([
  'cond-threshold',
  'act-fixed-qty',
  'scope-pick-one',
])

export interface AutomationUnlockDef {
  id: AutomationUnlockId
  title: string
  costCents: number
  /** Stall-only premium when minStage allows early purchase */
  stallPremiumCostCents?: number
  minStage: BusinessStage
  requires: AutomationUnlockId[]
  purchasable: boolean
}

export const AUTOMATION_UNLOCKS: AutomationUnlockDef[] = [
  {
    id: 'onec-core',
    title: '1С: Автоматизация',
    costCents: 2_500_000,
    minStage: 'stall',
    requires: [],
    purchasable: true,
  },
  {
    id: 'cond-threshold',
    title: 'Порог по остатку',
    costCents: 0,
    minStage: 'stall',
    requires: [],
    purchasable: false,
  },
  {
    id: 'act-fixed-qty',
    title: 'Фиксированный заказ',
    costCents: 0,
    minStage: 'stall',
    requires: [],
    purchasable: false,
  },
  {
    id: 'scope-pick-one',
    title: 'Точный товар',
    costCents: 0,
    minStage: 'stall',
    requires: [],
    purchasable: false,
  },
  {
    id: 'mem-rules-5',
    title: 'Память сервера: 5 правил',
    costCents: 1_800_000,
    minStage: 'stall',
    requires: ['onec-core'],
    purchasable: true,
  },
  {
    id: 'act-fill-to',
    title: 'Довести до уровня',
    costCents: 3_500_000,
    minStage: 'stall',
    requires: ['onec-core'],
    purchasable: true,
  },
  {
    id: 'mem-rules-10',
    title: 'Память сервера: 10 правил',
    costCents: 5_500_000,
    minStage: 'stall',
    requires: ['mem-rules-5'],
    purchasable: true,
  },
  {
    id: 'cond-pending',
    title: 'Учёт в пути',
    costCents: 4_000_000,
    minStage: 'stall',
    requires: ['act-fill-to'],
    purchasable: true,
  },
  {
    id: 'mem-rules-20',
    title: 'Память сервера: 20 правил',
    costCents: 28_000_000,
    minStage: 'shop',
    requires: ['mem-rules-10'],
    purchasable: true,
  },
  {
    id: 'scope-stall-five',
    title: 'Пакет «весь ларёк»',
    costCents: 4_500_000,
    minStage: 'stall',
    requires: ['cond-pending'],
    purchasable: true,
  },
  {
    id: 'cond-days-cover',
    title: 'Запас в днях',
    costCents: 18_000_000,
    stallPremiumCostCents: 27_000_000,
    minStage: 'stall',
    requires: ['scope-stall-five'],
    purchasable: true,
  },
  {
    id: 'demand-analytics',
    title: 'Планирование по продажам',
    costCents: 16_000_000,
    minStage: 'shop',
    requires: ['cond-days-cover'],
    purchasable: true,
  },
  {
    id: 'scope-full-catalog',
    title: 'Весь каталог этапа',
    costCents: 12_000_000,
    minStage: 'shop',
    requires: ['demand-analytics'],
    purchasable: true,
  },
  {
    id: 'tier-abc',
    title: 'Классы ABC',
    costCents: 25_000_000,
    stallPremiumCostCents: 37_500_000,
    minStage: 'stall',
    requires: ['scope-full-catalog'],
    purchasable: true,
  },
  {
    id: 'budget-daily',
    title: 'Лимит автозаказа в день',
    costCents: 20_000_000,
    minStage: 'shop',
    requires: ['tier-abc'],
    purchasable: true,
  },
  {
    id: 'scope-per-store',
    title: 'Правила по магазинам',
    costCents: 16_000_000,
    minStage: 'shop',
    requires: ['budget-daily'],
    purchasable: true,
  },
  {
    id: 'adapt-boost',
    title: 'Связка с адаптацией спроса',
    costCents: 11_000_000,
    minStage: 'shop',
    requires: ['scope-per-store'],
    purchasable: true,
  },
  {
    id: 'intel-price-monitor',
    title: 'Мониторинг цен конкурентов',
    costCents: 22_000_000,
    minStage: 'shop',
    requires: ['demand-analytics'],
    purchasable: true,
  },
  {
    id: 'stats-dashboard',
    title: 'BI-дашборд: графики и KPI',
    costCents: 18_000_000,
    minStage: 'shop',
    requires: ['intel-price-monitor'],
    purchasable: true,
  },
  {
    id: 'intel-turnover-analytics',
    title: 'Оборот и статистика конкурентов',
    costCents: 32_000_000,
    minStage: 'network',
    requires: ['stats-dashboard'],
    purchasable: true,
  },
]

const UNLOCK_BY_ID = new Map(AUTOMATION_UNLOCKS.map((def) => [def.id, def]))

function stageIndex(stage: BusinessStage): number {
  return STAGE_ORDER.indexOf(stage)
}

function meetsMinStage(state: SimulationState, minStage: BusinessStage): boolean {
  return stageIndex(state.stage) >= stageIndex(minStage)
}

export function getUnlockDef(id: AutomationUnlockId): AutomationUnlockDef | undefined {
  return UNLOCK_BY_ID.get(id)
}

export function isUnlockGranted(state: SimulationState, id: AutomationUnlockId): boolean {
  if (BUNDLED_WITH_ONEC.has(id)) {
    return state.automationUnlocks.includes('onec-core')
  }
  return state.automationUnlocks.includes(id)
}

export function getUnlockCostCents(state: SimulationState, id: AutomationUnlockId): number {
  const def = getUnlockDef(id)
  if (!def) return 0
  if (!def.purchasable) return 0

  if (state.stage === 'stall' && def.stallPremiumCostCents !== undefined) {
    return def.stallPremiumCostCents
  }

  return def.costCents
}

export type AutomationUnlockStatus = {
  id: AutomationUnlockId
  title: string
  granted: boolean
  purchased: boolean
  costCents: number
  canPurchase: boolean
  blockedReason?: string
}

export function canPurchaseUnlock(state: SimulationState, id: AutomationUnlockId): boolean {
  return listUnlockStatuses(state).find((item) => item.id === id)?.canPurchase ?? false
}

export function listUnlockStatuses(state: SimulationState): AutomationUnlockStatus[] {
  return AUTOMATION_UNLOCKS.map((def) => {
    const granted = isUnlockGranted(state, def.id)
    const costCents = getUnlockCostCents(state, def.id)

    if (!def.purchasable) {
      return {
        id: def.id,
        title: def.title,
        granted,
        purchased: false,
        costCents: 0,
        canPurchase: false,
        blockedReason: granted ? undefined : 'Входит в 1С: Автоматизация',
      }
    }

    if (granted) {
      return {
        id: def.id,
        title: def.title,
        granted: true,
        purchased: true,
        costCents,
        canPurchase: false,
      }
    }

    for (const req of def.requires) {
      if (!isUnlockGranted(state, req)) {
        const reqDef = getUnlockDef(req)
        return {
          id: def.id,
          title: def.title,
          granted: false,
          purchased: false,
          costCents,
          canPurchase: false,
          blockedReason: `Нужен модуль: ${reqDef?.title ?? req}`,
        }
      }
    }

    const needsShop =
      stageIndex(def.minStage) > stageIndex('stall') &&
      state.stage === 'stall' &&
      def.stallPremiumCostCents === undefined

    if (needsShop) {
      return {
        id: def.id,
        title: def.title,
        granted: false,
        purchased: false,
        costCents,
        canPurchase: false,
        blockedReason: 'Нужен этап: магазин',
      }
    }

    if (!meetsMinStage(state, def.minStage) && def.stallPremiumCostCents === undefined) {
      return {
        id: def.id,
        title: def.title,
        granted: false,
        purchased: false,
        costCents,
        canPurchase: false,
        blockedReason: `Нужен этап: ${def.minStage === 'shop' ? 'магазин' : def.minStage}`,
      }
    }

    if (state.companyCashCents < costCents) {
      return {
        id: def.id,
        title: def.title,
        granted: false,
        purchased: false,
        costCents,
        canPurchase: false,
        blockedReason: 'Недостаточно средств',
      }
    }

    return {
      id: def.id,
      title: def.title,
      granted: false,
      purchased: false,
      costCents,
      canPurchase: true,
    }
  })
}
