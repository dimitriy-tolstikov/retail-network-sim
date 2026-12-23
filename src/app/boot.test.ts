import { beforeEach, describe, expect, it } from 'vitest'
import { saveState } from '@/storage'
import { createTestSimulation } from '@/test/fixtures'
import { bootSimulator, resolveBootState } from './boot'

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
  })
})
