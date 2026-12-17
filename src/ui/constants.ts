export const SCREEN_KEYS = [
  'overview',
  'scheme',
  'operations',
  'totals',
  'automation',
  'adaptation',
  'stages',
  'settings',
] as const

export type ScreenKey = (typeof SCREEN_KEYS)[number]

export const SCREEN_OPTIONS: { label: string; value: ScreenKey }[] = [
  { label: 'Обзор', value: 'overview' },
  { label: 'Схема', value: 'scheme' },
  { label: 'Операции', value: 'operations' },
  { label: 'Итоги', value: 'totals' },
  { label: 'Автоматизация', value: 'automation' },
  { label: 'Адаптация', value: 'adaptation' },
  { label: 'Этапы', value: 'stages' },
  { label: 'Настройки', value: 'settings' },
]

export const OPERATION_LABELS = {
  order: 'Заказ',
  supply: 'Поставка',
  sale: 'Продажа',
  withdraw: 'Вывод',
  automation: 'Автоматизация',
  rent: 'Аренда',
  upgrade: 'Этап',
  register: 'Касса',
} as const

export const LOW_STOCK_THRESHOLD = 15

export const MONTH_DAYS = 30

export function createOperationId(): string {
  return `op-${crypto.randomUUID()}`
}
