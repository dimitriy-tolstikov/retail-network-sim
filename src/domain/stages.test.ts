import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import {
  CASH_REGISTER_COST_CENTS,
  NETWORK_UPGRADE_COST_CENTS,
  SHOP_UPGRADE_COST_CENTS,
} from './economy'
import { createInitialState } from './initialState'
import {
  buyCashRegister,
  evaluateStageProgress,
  getRequirementsToReach,
  getStageRequirements,
  NETWORK_EXTRA_PRODUCTS,
  SHOP_EXTRA_PRODUCTS,
  upgradeStage,
} from './stages'
import { DomainError } from './types'

describe('getStageRequirements', () => {
  it('returns cash requirement for stall→shop', () => {
    const reqs = getStageRequirements('stall')
    expect(reqs.map((r) => r.id)).toEqual(['cash'])
    expect(reqs[0]?.label).toMatch(/1\s*000\s*000|1000000/)
  })

  it('returns empty list for network (no further stage)', () => {
    expect(getStageRequirements('network')).toEqual([])
  })
})

describe('getRequirementsToReach', () => {
  it('returns empty for stall and maps later stages to prior thresholds', () => {
    expect(getRequirementsToReach('stall')).toEqual([])
    expect(getRequirementsToReach('shop')).toEqual(getStageRequirements('stall'))
    expect(getRequirementsToReach('network')).toEqual(getStageRequirements('shop'))
  })
})

describe('evaluateStageProgress', () => {
  it('allows stall→shop only when primary store can pay upgrade cost', () => {
    const poor = evaluateStageProgress(
      createTestSimulation({
        stage: 'stall',
        stores: [{ id: 'store-1', name: 'A', cashCents: SHOP_UPGRADE_COST_CENTS - 1, stock: [] }],
      }),
    )
    expect(poor.canUpgrade).toBe(false)
    expect(poor.upgradeCostCents).toBe(SHOP_UPGRADE_COST_CENTS)

    const ready = evaluateStageProgress(
      createTestSimulation({
        stage: 'stall',
        stores: [{ id: 'store-1', name: 'A', cashCents: SHOP_UPGRADE_COST_CENTS, stock: [] }],
      }),
    )
    expect(ready.canUpgrade).toBe(true)
    expect(ready.next).toBe('shop')
  })

  it('requires network upgrade cash for shop→network', () => {
    const early = evaluateStageProgress(
      createTestSimulation({
        stage: 'shop',
        stores: [{ id: 'store-1', name: 'A', cashCents: 1_000_000, stock: [] }],
      }),
    )
    expect(early.canUpgrade).toBe(false)

    const ready = evaluateStageProgress(
      createTestSimulation({
        stage: 'shop',
        stores: [{ id: 'store-1', name: 'A', cashCents: NETWORK_UPGRADE_COST_CENTS, stock: [] }],
      }),
    )
    expect(ready.canUpgrade).toBe(true)
  })

  it('cannot upgrade from network', () => {
    const progress = evaluateStageProgress(createTestSimulation({ stage: 'network', day: 100 }))
    expect(progress.next).toBeNull()
    expect(progress.canUpgrade).toBe(false)
    expect(progress.requirements).toEqual([])
  })
})

describe('upgradeStage', () => {
  const opts = { at: '2026-01-01T00:00:00.000Z', operationId: 'op-upgrade' }

  it('throws when requirements are not met', () => {
    const state = createTestSimulation({
      stage: 'stall',
      stores: [{ id: 'store-1', name: 'A', cashCents: 100, stock: [] }],
    })
    expect(() => upgradeStage(state, opts)).toThrow(DomainError)
    try {
      upgradeStage(state, opts)
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError)
      expect((error as DomainError).code).toBe('STAGE_REQUIREMENTS_NOT_MET')
    }
  })

  it('throws ALREADY_MAX_STAGE on network', () => {
    expect(() => upgradeStage(createTestSimulation({ stage: 'network', day: 100 }), opts)).toThrow(
      DomainError,
    )
  })

  it('stall→shop charges fee, expands catalog, renames store', () => {
    const start = createInitialState()
    const ready = {
      ...start,
      stores: [{ ...start.stores[0]!, cashCents: SHOP_UPGRADE_COST_CENTS + 50_000 }],
    }
    const next = upgradeStage(ready, opts)

    expect(next.stage).toBe('shop')
    expect(next.stores[0]?.cashCents).toBe(50_000)
    expect(next.stores[0]?.name).toBe('Магазин №1')
    expect(next.catalog).toHaveLength(10)
    expect(next.operations.some((op) => op.type === 'upgrade')).toBe(true)
    for (const product of SHOP_EXTRA_PRODUCTS) {
      expect(next.adaptation.demandMultipliers[product.id]).toBe(1)
      expect(next.adaptation.baselineDemand[product.id]).toBeGreaterThan(0)
    }
  })

  it('shop→network charges fee, expands to 20 SKUs and ensures ≥2 stores', () => {
    const stall = createInitialState()
    const shop = upgradeStage(
      {
        ...stall,
        stores: [{ ...stall.stores[0]!, cashCents: SHOP_UPGRADE_COST_CENTS }],
      },
      opts,
    )
    const network = upgradeStage(
      {
        ...shop,
        stores: [{ ...shop.stores[0]!, cashCents: NETWORK_UPGRADE_COST_CENTS }],
      },
      { ...opts, operationId: 'op-upgrade-2' },
    )

    expect(network.stage).toBe('network')
    expect(network.catalog).toHaveLength(20)
    expect(network.catalog.slice(10).map((p) => p.id)).toEqual(
      NETWORK_EXTRA_PRODUCTS.map((p) => p.id),
    )
    expect(network.stores.length).toBeGreaterThanOrEqual(2)
    expect(network.stores[1]?.cashCents).toBeGreaterThan(0)
  })

  it('does not add a second store when network already has ≥2', () => {
    const stall = createInitialState()
    const shop = upgradeStage(
      {
        ...stall,
        stores: [{ ...stall.stores[0]!, cashCents: SHOP_UPGRADE_COST_CENTS }],
      },
      opts,
    )
    const withTwo = {
      ...shop,
      stores: [
        { ...shop.stores[0]!, cashCents: NETWORK_UPGRADE_COST_CENTS },
        { id: 'store-2', name: 'Уже есть', cashCents: 1_000, stock: [] },
      ],
    }
    const network = upgradeStage(withTwo, { ...opts, operationId: 'op-upgrade-2' })
    expect(network.stores).toHaveLength(2)
    expect(network.stores[1]?.name).toBe('Уже есть')
  })
})

describe('buyCashRegister', () => {
  it('deducts cost and increments cashRegisters', () => {
    const state = createTestSimulation({
      cashRegisters: 1,
      stores: [
        {
          id: 'store-1',
          name: 'A',
          cashCents: CASH_REGISTER_COST_CENTS + 1_000,
          stock: [],
        },
      ],
    })

    const next = buyCashRegister(state, {
      at: '2026-01-01T00:00:00.000Z',
      operationId: 'op-reg',
    })

    expect(next.cashRegisters).toBe(2)
    expect(next.stores[0]?.cashCents).toBe(1_000)
    expect(next.operations[0]).toMatchObject({
      type: 'register',
      amountCents: CASH_REGISTER_COST_CENTS,
    })
  })

  it('rejects when cash is insufficient', () => {
    const state = createTestSimulation({
      stores: [{ id: 'store-1', name: 'A', cashCents: 100, stock: [] }],
    })
    expect(() =>
      buyCashRegister(state, { at: '2026-01-01T00:00:00.000Z', operationId: 'op-reg' }),
    ).toThrow(DomainError)
  })
})
