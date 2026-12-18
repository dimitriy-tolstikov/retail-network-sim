import { describe, expect, it } from 'vitest'
import { migrateAutomationUnlockIds } from './automationUnlockMigration'

describe('migrateAutomationUnlockIds', () => {
  it('maps auto-core to onec-core and grants default three rule slots', () => {
    expect(migrateAutomationUnlockIds(['auto-core'])).toEqual(['onec-core'])
  })

  it('upgrades legacy slot purchases to server memory tiers', () => {
    expect(migrateAutomationUnlockIds(['auto-core', 'auto-slot-5'])).toEqual([
      'onec-core',
      'mem-rules-5',
    ])
    expect(migrateAutomationUnlockIds(['auto-core', 'auto-slot-10'])).toEqual([
      'onec-core',
      'mem-rules-5',
      'mem-rules-10',
    ])
  })

  it('merges stats and demand unlocks into demand-analytics', () => {
    const ids = migrateAutomationUnlockIds(['auto-core', 'stats-window-7', 'param-from-demand'])
    expect(ids).toContain('onec-core')
    expect(ids).toContain('demand-analytics')
    expect(ids).not.toContain('stats-window-7')
  })

  it('drops removed cosmetic or dead unlock ids', () => {
    const ids = migrateAutomationUnlockIds([
      'auto-core',
      'preview-dry',
      'log-detail',
      'priority-queue',
    ])
    expect(ids).toEqual(['onec-core'])
  })

  it('passes through current ids unchanged', () => {
    expect(migrateAutomationUnlockIds(['onec-core', 'mem-rules-5', 'act-fill-to'])).toEqual([
      'onec-core',
      'mem-rules-5',
      'act-fill-to',
    ])
  })
})
