import { describe, expect, it } from 'vitest'
import { formatMoney } from './money'

describe('formatMoney', () => {
  it('formats cents as rubles with two fraction digits', () => {
    expect(formatMoney(10_000).replace(/\u00A0/g, ' ')).toBe('100,00 ₽')
    expect(formatMoney(0).replace(/\u00A0/g, ' ')).toBe('0,00 ₽')
    expect(formatMoney(120).replace(/\u00A0/g, ' ')).toBe('1,20 ₽')
  })
})
