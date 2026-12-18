/** Formats integer cents as a Russian ruble amount, e.g. 10000 -> "100,00 ₽". */
export function formatMoney(cents: number): string {
  const formatted = new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
  return formatted.replace(/[\u00A0\u202F]/g, ' ')
}
