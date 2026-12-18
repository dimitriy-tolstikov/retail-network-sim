import type { AutomationUnlockId } from './automationUnlockCatalog'

const LEGACY_SLOT_SLOTS: { id: string; slots: number }[] = [
  { id: 'auto-core', slots: 1 },
  { id: 'onec-core', slots: 3 },
  { id: 'auto-slot-2', slots: 2 },
  { id: 'auto-slot-3', slots: 3 },
  { id: 'mem-rules-5', slots: 5 },
  { id: 'auto-slot-5', slots: 5 },
  { id: 'mem-rules-10', slots: 10 },
  { id: 'auto-slot-10', slots: 10 },
  { id: 'mem-rules-20', slots: 20 },
]

const DIRECT_GAMEPLAY_MAP: Record<string, AutomationUnlockId | undefined> = {
  'auto-core': 'onec-core',
  'onec-core': 'onec-core',
  'act-fill-to': 'act-fill-to',
  'cond-pending': 'cond-pending',
  'scope-stall-five': 'scope-stall-five',
  'cond-days-cover': 'cond-days-cover',
  'scope-full-catalog': 'scope-full-catalog',
  'tier-abc': 'tier-abc',
  'budget-daily': 'budget-daily',
  'scope-per-store': 'scope-per-store',
  'adapt-boost': 'adapt-boost',
  'demand-analytics': 'demand-analytics',
  'stats-window-7': 'demand-analytics',
  'stats-window-30': 'demand-analytics',
  'param-from-demand': 'demand-analytics',
  'mem-rules-5': 'mem-rules-5',
  'mem-rules-10': 'mem-rules-10',
  'mem-rules-20': 'mem-rules-20',
}

const DROPPED_LEGACY = new Set([
  'preview-dry',
  'log-detail',
  'multi-policy-merge',
  'priority-queue',
  'template-presets',
  'exclude-list',
  'scope-store-override',
  'auto-slot-2',
  'auto-slot-3',
  'auto-slot-5',
  'auto-slot-10',
  'cond-threshold',
  'act-fixed-qty',
  'scope-pick-one',
])

function legacyMaxRuleSlots(unlockIds: readonly string[]): number {
  let max = 0
  for (const entry of LEGACY_SLOT_SLOTS) {
    if (unlockIds.includes(entry.id)) {
      max = Math.max(max, entry.slots)
    }
  }
  return max
}

function memoryTiersForSlots(slots: number): AutomationUnlockId[] {
  const tiers: AutomationUnlockId[] = []
  if (slots >= 5) tiers.push('mem-rules-5')
  if (slots >= 10) tiers.push('mem-rules-10')
  if (slots >= 20) tiers.push('mem-rules-20')
  return tiers
}

/** Normalizes persisted unlock ids after catalog redesign (1С automation tree). */
export function migrateAutomationUnlockIds(raw: readonly string[]): AutomationUnlockId[] {
  const next = new Set<AutomationUnlockId>()

  for (const id of raw) {
    if (DROPPED_LEGACY.has(id)) continue
    const mapped = DIRECT_GAMEPLAY_MAP[id]
    if (mapped) {
      next.add(mapped)
    }
  }

  if (raw.includes('auto-core') || raw.includes('onec-core') || next.has('onec-core')) {
    next.add('onec-core')
  }

  const maxSlots = Math.max(legacyMaxRuleSlots(raw), legacyMaxRuleSlots([...next]))
  for (const tier of memoryTiersForSlots(maxSlots)) {
    next.add(tier)
  }

  return [...next]
}
