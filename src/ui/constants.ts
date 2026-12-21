export const APP_TITLE = 'Симулятор розничной сети'

export const SCREEN_KEYS = [
  'overview',
  'operations',
  'totals',
  'automation',
  'stages',
  'city',
  'analytics',
] as const

export type ScreenKey = (typeof SCREEN_KEYS)[number]

export const SCREEN_OPTIONS: { label: string; value: ScreenKey }[] = [
  { label: 'Главная', value: 'overview' },
  { label: 'Операции', value: 'operations' },
  { label: 'Автоматика', value: 'automation' },
  { label: 'Отчёты', value: 'totals' },
  { label: 'Развитие', value: 'stages' },
  { label: 'Карта города', value: 'city' },
  { label: 'Аналитика', value: 'analytics' },
]

export const OPERATION_LABELS = {
  order: 'Заказ',
  supply: 'Поставка',
  sale: 'Продажа',
  withdraw: 'Вывод',
  automation: 'Автоматизация',
  rent: 'Аренда',
  storage: 'Хранение склада',
  writeoff: 'Списание',
  upgrade: 'Этап',
  register: 'Касса',
  automation_unlock: 'Модуль автозаказа',
  store_open: 'Открытие точки',
} as const

export const LOW_STOCK_THRESHOLD = 15

export const MONTH_DAYS = 30

export function createOperationId(): string {
  return `op-${crypto.randomUUID()}`
}

export function createAutomationRuleId(): string {
  return `rule-${crypto.randomUUID()}`
}
