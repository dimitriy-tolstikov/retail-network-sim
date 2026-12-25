import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import {
  CASH_REGISTER_COST_CENTS,
  GREENFIELD_STORE_COST_CENTS,
  NETWORK_UPGRADE_COST_CENTS,
  SHOP_UPGRADE_COST_CENTS,
} from './economy'
import { listCellsOfKind } from './cityLayout'
import { createDefaultCityMap } from './cityMap'
import { createInitialState } from './initialState'

function stageUpgradeOpts(operationId: string) {
  const state = createInitialState()
  const cityMap = createDefaultCityMap(state.catalog, state.adaptation)
  const occupiedByRivals = new Set(
    cityMap.competitors.map((c) => `${c.position.x},${c.position.y}`),
  )
  const vacantCommercial = listCellsOfKind(cityMap, 'commercial').filter(
    (spot) => !occupiedByRivals.has(`${spot.x},${spot.y}`),
  )
  const primaryVacant = vacantCommercial[0]!
  const secondary =
    vacantCommercial.find((spot) => spot.x !== primaryVacant.x || spot.y !== primaryVacant.y) ??
    vacantCommercial[1] ??
    primaryVacant
  return {
    at: '2026-01-01T00:00:00.000Z',
    operationId,
    placement: { position: { ...primaryVacant }, mode: 'greenfield' as const },
    networkStorePlacement: { position: { ...secondary }, mode: 'greenfield' as const },
  }
}
import {
  buyCashRegister,
  buyStorePlacement,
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
    expect(reqs.map((r) => r.id)).toEqual(['placement', 'cash'])
    expect(reqs[1]?.label).toMatch(/45\s*000|45000/)
  })

  it('returns empty list for network (no further stage)', () => {
    expect(getStageRequirements('network')).toEqual([])
  })
})

describe('placement purchase is a separate step before upgrade', () => {
  const stallReady = (companyCashCents: number) => ({ ...createInitialState(), companyCashCents })

  it('buyStorePlacement charges only the placement, stage stays put', () => {
    const opts = stageUpgradeOpts('op-placement')
    const next = buyStorePlacement(stallReady(GREENFIELD_STORE_COST_CENTS + 50_000), {
      placement: opts.placement,
      at: opts.at,
      operationId: opts.operationId,
    })
    expect(next.stage).toBe('stall')
    expect(next.companyCashCents).toBe(50_000)
    expect(next.purchasedPlacement?.costCents).toBe(GREENFIELD_STORE_COST_CENTS)
    expect(next.purchasedPlacement?.position).toEqual(opts.placement.position)
    expect(next.stores[0]?.position).not.toEqual(opts.placement.position)
  })

  it('upgrade after buying placement charges only the stage fee and spends the placement', () => {
    const opts = stageUpgradeOpts('op-upgrade-2step')
    const withPlacement = buyStorePlacement(
      stallReady(GREENFIELD_STORE_COST_CENTS + SHOP_UPGRADE_COST_CENTS + 50_000),
      { placement: opts.placement, at: opts.at, operationId: 'op-placement-buy' },
    )
    const next = upgradeStage(withPlacement, { at: opts.at, operationId: opts.operationId })
    expect(next.stage).toBe('shop')
    expect(next.companyCashCents).toBe(50_000)
    expect(next.purchasedPlacement ?? null).toBeNull()
    expect(next.stores[0]?.position).toEqual(opts.placement.position)
  })

  it('progress splits stage fee, placement cost and rent change', () => {
    const progress = evaluateStageProgress(stallReady(SHOP_UPGRADE_COST_CENTS))
    expect(progress.upgradeCostCents).toBe(SHOP_UPGRADE_COST_CENTS)
    expect(progress.placementCostCents).toBe(GREENFIELD_STORE_COST_CENTS)
    expect(progress.totalCostCents).toBe(SHOP_UPGRADE_COST_CENTS + GREENFIELD_STORE_COST_CENTS)
    expect(progress.currentDailyRentCents).toBe(30_000)
    expect(progress.nextDailyRentCents).toBe(200_000)
    expect(progress.canUpgrade).toBe(false)
    expect(progress.canBuyPlacement).toBe(true)
    expect(progress.placementPurchased).toBe(false)
  })

  it('with placement bought, only the stage fee gates the upgrade', () => {
    const opts = stageUpgradeOpts('op-placement-progress')
    const bought = buyStorePlacement(
      stallReady(GREENFIELD_STORE_COST_CENTS + SHOP_UPGRADE_COST_CENTS),
      { placement: opts.placement, at: opts.at, operationId: 'op-buy' },
    )
    const progress = evaluateStageProgress(bought)
    expect(progress.placementPurchased).toBe(true)
    expect(progress.placementCostCents).toBe(0)
    expect(progress.totalCostCents).toBe(SHOP_UPGRADE_COST_CENTS)
    expect(progress.canUpgrade).toBe(true)
    expect(progress.canBuyPlacement).toBe(false)
  })

  it('upgrade without bought placement or placement option is refused', () => {
    const opts = stageUpgradeOpts('op-no-placement')
    const ready = stallReady(SHOP_UPGRADE_COST_CENTS + GREENFIELD_STORE_COST_CENTS + 1_000)
    expect(() => upgradeStage(ready, { at: opts.at, operationId: opts.operationId })).toThrow(
      /площад|точк/i,
    )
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
  it('allows stall→shop only when placement is bought and company can pay the stage fee', () => {
    const bare = evaluateStageProgress(
      createTestSimulation({
        stage: 'stall',
        companyCashCents: SHOP_UPGRADE_COST_CENTS + GREENFIELD_STORE_COST_CENTS,
      }),
    )
    // Cash alone is not enough anymore: the plot must be bought first.
    expect(bare.canUpgrade).toBe(false)
    expect(bare.canBuyPlacement).toBe(true)
    expect(bare.upgradeCostCents).toBe(SHOP_UPGRADE_COST_CENTS)
    expect(bare.next).toBe('shop')
  })

  it('requires network upgrade cash for shop→network once placement is bought', () => {
    const early = evaluateStageProgress(
      createTestSimulation({
        stage: 'shop',
        companyCashCents: 1_000_000,
        purchasedPlacement: {
          position: { x: 0, y: 0 },
          mode: 'greenfield',
          costCents: GREENFIELD_STORE_COST_CENTS,
          purchasedOnDay: 1,
          forStage: 'network',
        },
      }),
    )
    expect(early.canUpgrade).toBe(false)

    const ready = evaluateStageProgress(
      createTestSimulation({
        stage: 'shop',
        companyCashCents: NETWORK_UPGRADE_COST_CENTS,
        purchasedPlacement: {
          position: { x: 0, y: 0 },
          mode: 'greenfield',
          costCents: GREENFIELD_STORE_COST_CENTS,
          purchasedOnDay: 1,
          forStage: 'network',
        },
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
  const opts = stageUpgradeOpts('op-upgrade')

  it('throws when requirements are not met', () => {
    const state = createTestSimulation({
      stage: 'stall',
      companyCashCents: 100,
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
    expect(() =>
      upgradeStage(createTestSimulation({ stage: 'network', day: 100 }), stageUpgradeOpts('op-x')),
    ).toThrow(DomainError)
  })

  it('stall→shop charges fee, expands catalog, renames store', () => {
    const start = createInitialState()
    const ready = {
      ...start,
      companyCashCents: SHOP_UPGRADE_COST_CENTS + GREENFIELD_STORE_COST_CENTS + 50_000,
    }
    const next = upgradeStage(ready, opts)

    expect(next.stage).toBe('shop')
    expect(next.companyCashCents).toBe(50_000)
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
        companyCashCents: SHOP_UPGRADE_COST_CENTS + GREENFIELD_STORE_COST_CENTS,
      },
      opts,
    )
    const network = upgradeStage(
      {
        ...shop,
        companyCashCents: NETWORK_UPGRADE_COST_CENTS + GREENFIELD_STORE_COST_CENTS,
      },
      { ...opts, operationId: 'op-upgrade-2' },
    )

    expect(network.stage).toBe('network')
    expect(network.catalog).toHaveLength(20)
    expect(network.catalog.slice(10).map((p) => p.id)).toEqual(
      NETWORK_EXTRA_PRODUCTS.map((p) => p.id),
    )
    expect(network.stores.length).toBeGreaterThanOrEqual(2)
    expect(network.stores[1]?.name).toBe('Магазин №2')
  })

  it('does not add a second store when network already has ≥2', () => {
    const stall = createInitialState()
    const shop = upgradeStage(
      {
        ...stall,
        companyCashCents: SHOP_UPGRADE_COST_CENTS + GREENFIELD_STORE_COST_CENTS,
      },
      opts,
    )
    const withTwo = {
      ...shop,
      companyCashCents: NETWORK_UPGRADE_COST_CENTS,
      stores: [shop.stores[0]!, { id: 'store-2', name: 'Уже есть', stockLots: [] }],
    }
    const network = upgradeStage(withTwo, { ...opts, operationId: 'op-upgrade-2' })
    expect(network.stores).toHaveLength(2)
    expect(network.stores[1]?.name).toBe('Уже есть')
  })
})

describe('buyCashRegister', () => {
  it('rejects on stall stage', () => {
    const state = createTestSimulation({
      stage: 'stall',
      companyCashCents: CASH_REGISTER_COST_CENTS + 1_000,
    })
    try {
      buyCashRegister(state, { at: '2026-01-01T00:00:00.000Z', operationId: 'op-reg' })
      expect.fail('expected buyCashRegister to throw')
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError)
      expect((error as DomainError).code).toBe('STAGE_REQUIREMENTS_NOT_MET')
    }
  })

  it('deducts cost and increments cashRegisters', () => {
    const state = createTestSimulation({
      stage: 'shop',
      cashRegisters: 1,
      companyCashCents: CASH_REGISTER_COST_CENTS + 1_000,
    })

    const next = buyCashRegister(state, {
      at: '2026-01-01T00:00:00.000Z',
      operationId: 'op-reg',
    })

    expect(next.cashRegisters).toBe(2)
    expect(next.companyCashCents).toBe(1_000)
    expect(next.operations[0]).toMatchObject({
      type: 'register',
      amountCents: CASH_REGISTER_COST_CENTS,
    })
  })

  it('rejects when cash is insufficient', () => {
    const state = createTestSimulation({
      stage: 'shop',
      companyCashCents: 100,
    })
    expect(() =>
      buyCashRegister(state, { at: '2026-01-01T00:00:00.000Z', operationId: 'op-reg' }),
    ).toThrow(DomainError)
  })
})
