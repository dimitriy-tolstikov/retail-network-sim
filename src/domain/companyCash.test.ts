import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { adjustCompanyCash } from './companyCash'
import { DomainError } from './types'

describe('adjustCompanyCash', () => {
  it('adds and subtracts from company balance', () => {
    const state = createTestSimulation({ companyCashCents: 1_000 })
    const credited = adjustCompanyCash(state, 500)
    expect(credited.companyCashCents).toBe(1_500)
    expect(adjustCompanyCash(credited, -300).companyCashCents).toBe(1_200)
  })

  it('throws when debit exceeds balance', () => {
    const state = createTestSimulation({ companyCashCents: 100 })
    expect(() => adjustCompanyCash(state, -200, 'нет денег')).toThrow(DomainError)
  })

  it('formats default insufficient-cash message in rubles', () => {
    const state = createTestSimulation({ companyCashCents: 100 })
    try {
      adjustCompanyCash(state, -200)
      expect.fail('expected DomainError')
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError)
      expect((error as DomainError).message).toContain('2,00 ₽')
      expect((error as DomainError).message).toContain('1,00 ₽')
      expect((error as DomainError).message).not.toMatch(/коп/)
    }
  })
})
