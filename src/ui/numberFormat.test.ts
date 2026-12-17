import { describe, expect, it } from 'vitest'
import { formatGroupedInputValue, parseGroupedInputValue, toInputNumberValue } from './numberFormat'

describe('formatGroupedInputValue', () => {
  it('adds space thousand separators', () => {
    expect(formatGroupedInputValue(10_000)).toBe('10 000')
    expect(formatGroupedInputValue(1_234_567)).toBe('1 234 567')
    expect(formatGroupedInputValue(40)).toBe('40')
  })

  it('keeps fractional part with a decimal comma', () => {
    expect(formatGroupedInputValue(10_000.5)).toBe('10 000,5')
    expect(formatGroupedInputValue('1234.56')).toBe('1 234,56')
  })

  it('returns empty string for empty values', () => {
    expect(formatGroupedInputValue(undefined)).toBe('')
    expect(formatGroupedInputValue('')).toBe('')
  })
})

describe('parseGroupedInputValue', () => {
  it('strips spaces and accepts decimal comma', () => {
    expect(parseGroupedInputValue('10 000')).toBe('10000')
    expect(parseGroupedInputValue('10 000,50')).toBe('10000.50')
  })

  it('handles empty input', () => {
    expect(parseGroupedInputValue(undefined)).toBe('')
    expect(parseGroupedInputValue('')).toBe('')
  })
})

describe('toInputNumberValue', () => {
  it('keeps finite numbers and parses numeric strings', () => {
    expect(toInputNumberValue(40)).toBe(40)
    expect(toInputNumberValue('10000')).toBe(10_000)
    expect(toInputNumberValue(null)).toBeNull()
    expect(toInputNumberValue('')).toBeNull()
    expect(toInputNumberValue('abc')).toBeNull()
  })
})
