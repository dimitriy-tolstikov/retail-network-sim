import { describe, expect, it } from 'vitest'
import { formatInteger } from './formatInteger'

describe('formatInteger', () => {
  it('adds space thousand separators', () => {
    expect(formatInteger(10_000)).toBe('10 000')
    expect(formatInteger(1_000_000)).toBe('1 000 000')
    expect(formatInteger(40)).toBe('40')
    expect(formatInteger(-1_234)).toBe('-1 234')
  })
})
