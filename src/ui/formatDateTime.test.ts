import { describe, expect, it } from 'vitest'
import { formatOperationDateTime } from './formatDateTime'

describe('formatOperationDateTime', () => {
  it('formats a valid ISO string for ru-RU display', () => {
    const iso = '2027-01-15T21:30:00.350Z'
    const formatted = formatOperationDateTime(iso)
    const expected = new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso))

    expect(formatted).toBe(expected)
    expect(formatted).not.toContain('T')
    expect(formatted).not.toContain('Z')
  })

  it('returns the original string when parsing fails', () => {
    expect(formatOperationDateTime('not-a-date')).toBe('not-a-date')
  })
})
