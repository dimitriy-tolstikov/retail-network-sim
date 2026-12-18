import { describe, expect, it } from 'vitest'
import { formatMoney } from './money'

describe('formatMoney', () => {
  it('formats cents as rubles with two fraction digits', () => {
    expect(formatMoney(10_000)).toBe('100,00 ₽')
    expect(formatMoney(0)).toBe('0,00 ₽')
    expect(formatMoney(120)).toBe('1,20 ₽')
  })

  it('groups large ruble amounts with regular spaces', () => {
    expect(formatMoney(100_000_000)).toBe('1 000 000,00 ₽')
  })
})
