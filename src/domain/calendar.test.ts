import { describe, expect, it } from 'vitest'
import { getWeekdayLabel } from './calendar'

describe('getWeekdayLabel', () => {
  it('maps day 1 to Monday and cycles every 7 days', () => {
    expect(getWeekdayLabel(1)).toBe('понедельник')
    expect(getWeekdayLabel(2)).toBe('вторник')
    expect(getWeekdayLabel(7)).toBe('воскресенье')
    expect(getWeekdayLabel(8)).toBe('понедельник')
    expect(getWeekdayLabel(14)).toBe('воскресенье')
  })
})
