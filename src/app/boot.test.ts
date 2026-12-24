import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY, saveState } from '@/storage'
import { STORAGE_BACKUP_KEY } from '@/storage/persistence'
import { createTestSimulation } from '@/test/fixtures'
import { bootSimulator, resolveBootOutcome, resolveBootState } from './boot'

describe('resolveBootState', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('prefers the saved state over the fallback', () => {
    const saved = createTestSimulation({ companyCashCents: 123_400 })
    saveState(saved)

    const state = resolveBootState(createTestSimulation({ companyCashCents: 55_500 }))

    expect(state.companyCashCents).toBe(123_400)
  })

  it('uses the provided initial state when storage is empty', () => {
    const initial = createTestSimulation({ companyCashCents: 55_500 })

    expect(resolveBootState(initial).companyCashCents).toBe(55_500)
  })

  it('creates a fresh state with a generated city map when nothing is available', () => {
    const state = resolveBootState()

    expect(state.cityMap?.cells?.length).toBeGreaterThan(0)
    expect(state.cityMap?.mapCreated).toBe(true)
  })

  it('builds the city map for a legacy state without one', () => {
    const legacy = { ...createTestSimulation(), cityMap: undefined }

    const state = resolveBootState(legacy)

    expect(state.cityMap?.cells?.length).toBeGreaterThan(0)
    expect(state.cityMap?.mapCreated).toBe(true)
  })
})

describe('resolveBootOutcome', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('loads a normal save without a warning', () => {
    saveState(createTestSimulation({ companyCashCents: 999 }))

    const result = resolveBootOutcome()

    expect(result.state.companyCashCents).toBe(999)
    expect(result.warning).toBeUndefined()
  })

  it('backs up a save with invalid JSON and starts from the fallback', () => {
    const raw = '{"version":5,"state":'
    localStorage.setItem(STORAGE_KEY, raw)

    const result = resolveBootOutcome(createTestSimulation({ companyCashCents: 55_500 }))

    expect(result.warning).toMatchObject({
      kind: 'invalid-save',
      backupKey: STORAGE_BACKUP_KEY,
      backupSaved: true,
    })
    expect(localStorage.getItem(STORAGE_BACKUP_KEY)).toBe(raw)
    // The original save is not overwritten until the user acts.
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw)
    expect(result.state.companyCashCents).toBe(55_500)
  })

  it('backs up a save written by a newer schema version', () => {
    const raw = JSON.stringify({
      version: 6,
      savedAt: new Date().toISOString(),
      state: createTestSimulation(),
    })
    localStorage.setItem(STORAGE_KEY, raw)

    const result = resolveBootOutcome()

    expect(result.warning?.reason).toMatch(/version/i)
    expect(result.warning?.backupSaved).toBe(true)
    expect(localStorage.getItem(STORAGE_BACKUP_KEY)).toBe(raw)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw)
    expect(result.state.cityMap?.cells?.length).toBeGreaterThan(0)
  })

  it('still warns when the backup cannot be written', () => {
    const raw = '{broken'
    localStorage.setItem(STORAGE_KEY, raw)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    })

    const result = resolveBootOutcome()

    expect(result.warning).toMatchObject({ backupSaved: false, raw })
    expect(localStorage.getItem(STORAGE_BACKUP_KEY)).toBeNull()
  })
})

describe('bootSimulator', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('lets the loader paint and waits for fonts before reporting the state', async () => {
    const events: string[] = []

    const result = await bootSimulator({
      waitForPaint: async () => {
        events.push('paint')
      },
      waitForFonts: async () => {
        events.push('fonts')
      },
    })

    expect(events).toEqual(['paint', 'fonts'])
    expect(result.state.cityMap?.cells?.length).toBeGreaterThan(0)
    expect(result.warning).toBeUndefined()
  })

  it('reports an unreadable save after the startup work', async () => {
    localStorage.setItem(STORAGE_KEY, '{broken')

    const result = await bootSimulator({
      waitForPaint: async () => undefined,
      waitForFonts: async () => undefined,
    })

    expect(result.warning?.kind).toBe('invalid-save')
    expect(localStorage.getItem(STORAGE_BACKUP_KEY)).toBe('{broken')
  })
})
