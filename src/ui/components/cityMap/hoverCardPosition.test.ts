import { describe, expect, it } from 'vitest'
import { placeHoverCard } from './hoverCardPosition'

describe('placeHoverCard', () => {
  const base = {
    pointerX: 200,
    pointerY: 150,
    hostWidth: 600,
    hostHeight: 400,
    cardWidth: 248,
    cardHeight: 120,
  }

  it('centers the card above the pointer by default', () => {
    const p = placeHoverCard(base)
    expect(p.left).toBe(200 - 124)
    expect(p.top).toBe(150 - 10)
  })

  it('keeps the card inside the host vertically', () => {
    const top = placeHoverCard({ ...base, pointerY: 40 }).top
    // Card bottom edge (top) must clear the card height + margin.
    expect(top).toBeGreaterThanOrEqual(120 + 10)
    const low = placeHoverCard({ ...base, pointerY: 395 }).top
    expect(low).toBeLessThanOrEqual(400 - 10)
  })

  it('keeps the card inside the host horizontally', () => {
    expect(placeHoverCard({ ...base, pointerX: 5 }).left).toBe(10)
    expect(placeHoverCard({ ...base, pointerX: 595 }).left).toBe(600 - 248 - 10)
  })

  it('anchors to the left margin when the host is narrower than the card', () => {
    const p = placeHoverCard({ ...base, hostWidth: 200 })
    expect(p.left).toBe(10)
  })

  it('adds the lift offset before clamping', () => {
    // Raw top = 200 - 10 - 150 = 40, clamped up to cardHeight + margin.
    const lifted = placeHoverCard({ ...base, pointerY: 200, liftOffsetY: 150 })
    expect(lifted.top).toBe(130)
    // Lift applies fully when the raw top is still inside the host.
    const free = placeHoverCard({ ...base, pointerY: 300, liftOffsetY: 50 })
    expect(free.top).toBe(240)
  })
})
