import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAutomationRuleId, createOperationId } from './constants'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('id factories', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses crypto.randomUUID when available', () => {
    vi.stubGlobal('crypto', {
      randomUUID: () => '11111111-1111-4111-8111-111111111111',
    })

    expect(createOperationId()).toBe('op-11111111-1111-4111-8111-111111111111')
    expect(createAutomationRuleId()).toBe('rule-11111111-1111-4111-8111-111111111111')
  })

  it('falls back to a v4-shaped id without randomUUID (insecure context)', () => {
    vi.stubGlobal('crypto', {})

    expect(createOperationId()).toMatch(/^op-/)
    expect(createOperationId().slice(3)).toMatch(UUID_V4)
    expect(createAutomationRuleId()).toMatch(/^rule-/)
    expect(createAutomationRuleId().slice(5)).toMatch(UUID_V4)
  })

  it('falls back to Math.random when crypto is missing entirely', () => {
    vi.stubGlobal('crypto', undefined)

    expect(createOperationId().slice(3)).toMatch(UUID_V4)
  })
})
