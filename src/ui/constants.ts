export const APP_TITLE = 'Симулятор розничной сети'

export const SCREEN_KEYS = [
  'overview',
  'operations',
  'totals',
  'automation',
  'stages',
  'stores',
  'analytics',
] as const

export type ScreenKey = (typeof SCREEN_KEYS)[number]

export const SCREEN_OPTIONS: { label: string; value: ScreenKey }[] = [
  { label: 'Главная', value: 'overview' },
  { label: 'Операции', value: 'operations' },
  { label: 'Автоматика', value: 'automation' },
  { label: 'Отчёты', value: 'totals' },
  { label: 'Развитие', value: 'stages' },
  { label: 'Точки', value: 'stores' },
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
  credit: 'Кредит',
  debt_repay: 'Погашение долга',
  asset_sale: 'Продажа актива',
  debug_grant: 'Начисление (отладка)',
} as const

export const LOW_STOCK_THRESHOLD = 15

export const MONTH_DAYS = 30

/**
 * RFC 4122 v4 id. `crypto.randomUUID` exists only in secure contexts, so keep a
 * fallback for LAN testing over plain HTTP.
 */
function randomUuid(): string {
  const source = globalThis.crypto
  if (source && typeof source.randomUUID === 'function') {
    return source.randomUUID()
  }

  const bytes = new Uint8Array(16)
  if (source && typeof source.getRandomValues === 'function') {
    source.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256)
    }
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function createOperationId(): string {
  return `op-${randomUuid()}`
}

export function createAutomationRuleId(): string {
  return `rule-${randomUuid()}`
}
