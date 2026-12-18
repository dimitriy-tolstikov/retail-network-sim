import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { canPurchaseUnlock, getUnlockCostCents, isUnlockGranted } from './automationUnlockCatalog'
import {
  buyAutomationUnlock,
  getMaxAutomationRuleSlots,
  hasAutomationUnlock,
} from './automationUnlocks'
import { DomainError } from './types'

describe('isUnlockGranted', () => {
  it('grants cond-threshold with auto-core without separate purchase', () => {
    const state = createTestSimulation({ automationUnlocks: ['auto-core'] })
    expect(isUnlockGranted(state, 'cond-threshold')).toBe(true)
    expect(isUnlockGranted(state, 'act-fixed-qty')).toBe(true)
    expect(isUnlockGranted(state, 'scope-pick-one')).toBe(true)
  })

  it('denies paid unlocks until purchased', () => {
    const state = createTestSimulation({ automationUnlocks: ['auto-core'] })
    expect(isUnlockGranted(state, 'act-fill-to')).toBe(false)
    expect(hasAutomationUnlock(state, 'act-fill-to')).toBe(false)
  })
})

describe('getUnlockCostCents', () => {
  it('applies stall premium for cond-days-cover and tier-abc on stall', () => {
    const stall = createTestSimulation({ stage: 'stall' })
    expect(getUnlockCostCents(stall, 'cond-days-cover')).toBe(27_000_000)
    expect(getUnlockCostCents(stall, 'tier-abc')).toBe(37_500_000)

    const shop = createTestSimulation({ stage: 'shop' })
    expect(getUnlockCostCents(shop, 'cond-days-cover')).toBe(18_000_000)
    expect(getUnlockCostCents(shop, 'tier-abc')).toBe(25_000_000)
  })
})

describe('buyAutomationUnlock', () => {
  const opts = { at: '2026-01-01T00:00:00.000Z', operationId: 'op-unlock' }

  it('purchases auto-core and records operation', () => {
    const state = createTestSimulation({ companyCashCents: 5_000_000 })
    const next = buyAutomationUnlock(state, 'auto-core', opts)

    expect(hasAutomationUnlock(next, 'auto-core')).toBe(true)
    expect(next.companyCashCents).toBe(2_500_000)
    expect(next.operations.some((op) => op.type === 'automation_unlock')).toBe(true)
  })

  it('rejects when prerequisites are missing', () => {
    const state = createTestSimulation({ companyCashCents: 1_000_000 })
    expect(() => buyAutomationUnlock(state, 'auto-slot-2', opts)).toThrow(DomainError)
  })

  it('rejects shop-tier unlock on stall when minStage is shop', () => {
    const state = createTestSimulation({
      stage: 'stall',
      companyCashCents: 10_000_000,
      automationUnlocks: ['auto-core', 'scope-stall-five'],
    })
    expect(canPurchaseUnlock(state, 'scope-full-catalog')).toBe(false)
    expect(() => buyAutomationUnlock(state, 'scope-full-catalog', opts)).toThrow(DomainError)
  })
})

describe('getMaxAutomationRuleSlots', () => {
  it('returns 0 without core and scales with slot unlocks', () => {
    expect(getMaxAutomationRuleSlots(createTestSimulation())).toBe(0)
    expect(
      getMaxAutomationRuleSlots(createTestSimulation({ automationUnlocks: ['auto-core'] })),
    ).toBe(1)
    expect(
      getMaxAutomationRuleSlots(
        createTestSimulation({ automationUnlocks: ['auto-core', 'auto-slot-2', 'auto-slot-3'] }),
      ),
    ).toBe(3)
    expect(
      getMaxAutomationRuleSlots(
        createTestSimulation({
          automationUnlocks: ['auto-core', 'auto-slot-2', 'auto-slot-3', 'auto-slot-5'],
        }),
      ),
    ).toBe(5)
  })
})
