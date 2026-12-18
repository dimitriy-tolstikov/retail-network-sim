import { STAGE_ORDER } from './stages'
import type { BusinessStage, SimulationState } from './types'

export type AutomationUnlockId =
  | 'auto-core'
  | 'auto-slot-2'
  | 'auto-slot-3'
  | 'act-fill-to'
  | 'scope-stall-five'
  | 'cond-pending'
  | 'preview-dry'
  | 'log-detail'
  | 'cond-threshold'
  | 'act-fixed-qty'
  | 'scope-pick-one'
  | 'scope-full-catalog'
  | 'cond-days-cover'
  | 'param-from-demand'
  | 'stats-window-7'
  | 'stats-window-30'
  | 'tier-abc'
  | 'exclude-list'
  | 'budget-daily'
  | 'priority-queue'
  | 'scope-per-store'
  | 'scope-store-override'
  | 'adapt-boost'
  | 'auto-slot-5'
  | 'auto-slot-10'
  | 'template-presets'
  | 'multi-policy-merge'

const BUNDLED_WITH_AUTO_CORE: ReadonlySet<AutomationUnlockId> = new Set([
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
    id: 'auto-core',
    title: 'Модуль автозаказа',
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
    id: 'auto-slot-2',
    title: 'Второй слот правила',
    costCents: 1_500_000,
    minStage: 'stall',
    requires: ['auto-core'],
    purchasable: true,
  },
  {
    id: 'act-fill-to',
    title: 'Довести до уровня',
    costCents: 3_500_000,
    minStage: 'stall',
    requires: ['auto-core'],
    purchasable: true,
  },
  {
    id: 'scope-stall-five',
    title: 'Пакет «весь ларёк»',
    costCents: 4_500_000,
    minStage: 'stall',
    requires: ['auto-core'],
    purchasable: true,
  },
  {
    id: 'cond-pending',
    title: 'Учёт в пути',
    costCents: 4_000_000,
    minStage: 'stall',
    requires: ['auto-core'],
    purchasable: true,
  },
  {
    id: 'preview-dry',
    title: 'Пробный прогон',
    costCents: 2_000_000,
    minStage: 'stall',
    requires: ['auto-core'],
    purchasable: true,
  },
  {
    id: 'log-detail',
    title: 'Подробный журнал',
    costCents: 1_800_000,
    minStage: 'stall',
    requires: ['auto-core'],
    purchasable: true,
  },
  {
    id: 'auto-slot-3',
    title: 'Третий слот',
    costCents: 3_000_000,
    minStage: 'stall',
    requires: ['auto-slot-2'],
    purchasable: true,
  },
  {
    id: 'multi-policy-merge',
    title: 'Слияние конфликтов',
    costCents: 4_500_000,
    minStage: 'stall',
    requires: ['auto-core'],
    purchasable: true,
  },
  {
    id: 'scope-full-catalog',
    title: 'Весь каталог этапа',
    costCents: 12_000_000,
    minStage: 'shop',
    requires: ['auto-core', 'scope-stall-five'],
    purchasable: true,
  },
  {
    id: 'exclude-list',
    title: 'Исключения',
    costCents: 7_000_000,
    minStage: 'shop',
    requires: ['scope-full-catalog'],
    purchasable: true,
  },
  {
    id: 'cond-days-cover',
    title: 'Запас в днях',
    costCents: 18_000_000,
    stallPremiumCostCents: 27_000_000,
    minStage: 'stall',
    requires: ['auto-core'],
    purchasable: true,
  },
  {
    id: 'param-from-demand',
    title: 'Порог из спроса',
    costCents: 9_000_000,
    minStage: 'shop',
    requires: ['cond-days-cover'],
    purchasable: true,
  },
  {
    id: 'stats-window-7',
    title: 'Статистика 7 дней',
    costCents: 15_000_000,
    minStage: 'shop',
    requires: ['cond-days-cover'],
    purchasable: true,
  },
  {
    id: 'stats-window-30',
    title: 'Статистика 30 дней',
    costCents: 22_000_000,
    minStage: 'shop',
    requires: ['stats-window-7'],
    purchasable: true,
  },
  {
    id: 'tier-abc',
    title: 'Классы ABC',
    costCents: 25_000_000,
    stallPremiumCostCents: 37_500_000,
    minStage: 'stall',
    requires: ['stats-window-7'],
    purchasable: true,
  },
  {
    id: 'budget-daily',
    title: 'Лимит автозаказа',
    costCents: 20_000_000,
    minStage: 'shop',
    requires: ['scope-full-catalog'],
    purchasable: true,
  },
  {
    id: 'priority-queue',
    title: 'Приоритеты',
    costCents: 13_000_000,
    minStage: 'shop',
    requires: ['budget-daily'],
    purchasable: true,
  },
  {
    id: 'scope-per-store',
    title: 'По магазинам',
    costCents: 16_000_000,
    minStage: 'shop',
    requires: ['scope-full-catalog'],
    purchasable: true,
  },
  {
    id: 'scope-store-override',
    title: 'Разные цели по точкам',
    costCents: 9_500_000,
    minStage: 'shop',
    requires: ['scope-per-store'],
    purchasable: true,
  },
  {
    id: 'adapt-boost',
    title: 'Связка с адаптацией',
    costCents: 11_000_000,
    minStage: 'shop',
    requires: ['cond-days-cover'],
    purchasable: true,
  },
  {
    id: 'auto-slot-5',
    title: 'Пятый слот политики',
    costCents: 8_000_000,
    minStage: 'shop',
    requires: ['auto-slot-3'],
    purchasable: true,
  },
  {
    id: 'auto-slot-10',
    title: 'Десятый слот',
    costCents: 35_000_000,
    minStage: 'shop',
    requires: ['auto-slot-5'],
    purchasable: true,
  },
  {
    id: 'template-presets',
    title: 'Шаблоны политик',
    costCents: 6_000_000,
    minStage: 'shop',
    requires: ['cond-days-cover'],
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
  if (BUNDLED_WITH_AUTO_CORE.has(id)) {
    return state.automationUnlocks.includes('auto-core')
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
        blockedReason: granted ? undefined : 'Входит в модуль автозаказа',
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
