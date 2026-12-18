/** Formats an integer with space thousand separators, e.g. 10000 -> "10 000". */
export function formatInteger(value: number): string {
  if (!Number.isFinite(value)) return String(value)
  const negative = value < 0
  const grouped = String(Math.trunc(Math.abs(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return negative ? `-${grouped}` : grouped
}
