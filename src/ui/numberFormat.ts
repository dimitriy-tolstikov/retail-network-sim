import type { InputNumberProps } from 'antd'
import { formatInteger } from '@/domain/formatInteger'

/** Formats InputNumber display with space thousand separators, e.g. 10000 -> "10 000". */
export function formatGroupedInputValue(value: string | number | undefined): string {
  if (value === undefined || value === null || value === '') return ''

  const raw = String(value)
  const negative = raw.startsWith('-')
  const unsigned = negative ? raw.slice(1) : raw
  const [intPart, fracPart] = unsigned.split('.')
  const intValue = Number(intPart)
  const grouped = Number.isFinite(intValue) ? formatInteger(intValue) : intPart
  const body = fracPart !== undefined ? `${grouped},${fracPart}` : grouped
  return negative ? `-${body}` : body
}

/** Parses a grouped InputNumber string back for Ant Design (spaces out, comma -> dot). */
export function parseGroupedInputValue(value: string | undefined): string {
  return (value ?? '').replace(/\s/g, '').replace(',', '.')
}

/** Shared Ant Design InputNumber props for money and quantity fields. */
export const groupedInputNumberProps = {
  formatter: formatGroupedInputValue,
  // Ant Design accepts a normalized string here at runtime; generics expect number.
  parser: parseGroupedInputValue as unknown as NonNullable<InputNumberProps<number>['parser']>,
} as const satisfies Pick<InputNumberProps<number>, 'formatter' | 'parser'>

/** Normalizes Ant Design InputNumber onChange values (string while typing) to number | null. */
export function toInputNumberValue(value: string | number | null): number | null {
  if (value == null || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}
