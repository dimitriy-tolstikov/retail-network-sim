import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { getCityMap } from '@/domain'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { CityMapDiagram } from './CityMapDiagram'
import { isoCenterXY } from './cityMapIsoLayout'

vi.mock('./cityMapIsoLayout', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./cityMapIsoLayout')>()
  return { ...actual, isoCenterXY: vi.fn(actual.isoCenterXY) }
})

function parseViewBox(svg: SVGSVGElement): { x: number; y: number; w: number; h: number } {
  const [x, y, w, h] = (svg.getAttribute('viewBox') ?? '').split(' ').map((part) => Number(part))
  return { x: x!, y: y!, w: w!, h: h! }
}

function stubHostRect(svg: SVGSVGElement): HTMLElement {
  const host = svg.parentElement as HTMLElement
  const rect = {
    left: 0,
    top: 0,
    width: 800,
    height: 400,
    right: 800,
    bottom: 400,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect
  vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(rect)
  vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(rect)
  return host
}

describe('CityMapDiagram', () => {
  it('renders city map with legend and hint area', () => {
    renderUi(<CityMapDiagram state={createTestSimulation()} />)
    expect(screen.getByLabelText('Карта города')).toBeInTheDocument()
    expect(screen.getByText(/ваши магазины/i)).toBeInTheDocument()
    expect(screen.getByText(/конкуренты/i)).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /спрос/i })).toBeInTheDocument()
  })

  it('hides competitor name tags when the label checkbox is off', async () => {
    const state = createTestSimulation()
    const rivalName = getCityMap(state).competitors[0]!.name
    const { user } = renderUi(<CityMapDiagram state={state} />)
    const mapSvg = screen.getByRole('img', { name: /изометрическая карта/i })
    const rivalLabelTexts = (): SVGTextElement[] =>
      Array.from(mapSvg.querySelectorAll('text')).filter((el) => el.textContent === rivalName)
    expect(rivalLabelTexts().length).toBeGreaterThan(0)
    await user.click(screen.getByRole('checkbox', { name: /подписи конкурентов/i }))
    expect(rivalLabelTexts()).toHaveLength(0)
  })

  it('pans at the initial zoom level', () => {
    renderUi(<CityMapDiagram state={createTestSimulation()} />)
    const svg = screen.getByRole('img', {
      name: /изометрическая карта/i,
    }) as unknown as SVGSVGElement
    const host = stubHostRect(svg)
    const before = parseViewBox(svg)

    fireEvent.pointerDown(host, { pointerId: 1, button: 0, clientX: 400, clientY: 200 })
    fireEvent.pointerMove(host, { pointerId: 1, clientX: 440, clientY: 210 })
    fireEvent.pointerUp(host, { pointerId: 1, clientX: 440, clientY: 210 })

    const after = parseViewBox(svg)
    // A real drag must move the view, not just float noise from the clamp.
    expect(before.x - after.x).toBeGreaterThan(5)
    expect(before.y - after.y).toBeGreaterThan(2)
  })

  it('keeps panning the map after zooming in deeply', () => {
    renderUi(<CityMapDiagram state={createTestSimulation()} />)
    const svg = screen.getByRole('img', {
      name: /изометрическая карта/i,
    }) as unknown as SVGSVGElement
    const host = stubHostRect(svg)

    // Zoom in far past the old ~1.6x threshold where panning used to pin.
    for (let i = 0; i < 12; i += 1) {
      fireEvent.wheel(host, { deltaY: -300, clientX: 400, clientY: 200 })
    }
    const zoomed = parseViewBox(svg)
    expect(zoomed.w).toBeLessThan(200)

    fireEvent.pointerDown(host, { pointerId: 1, button: 0, clientX: 400, clientY: 200 })
    fireEvent.pointerMove(host, { pointerId: 1, clientX: 460, clientY: 220 })
    fireEvent.pointerUp(host, { pointerId: 1, clientX: 460, clientY: 220 })

    const panned = parseViewBox(svg)
    expect(panned.x).toBeLessThan(zoomed.x)
    expect(panned.y).toBeLessThan(zoomed.y)
  })

  it('does not rebuild the city scene while dragging', () => {
    renderUi(<CityMapDiagram state={createTestSimulation()} />)
    const svg = screen.getByRole('img', {
      name: /изометрическая карта/i,
    }) as unknown as SVGSVGElement
    const host = stubHostRect(svg)
    const cellCenterCalls = vi.mocked(isoCenterXY)
    cellCenterCalls.mockClear()

    fireEvent.pointerDown(host, { pointerId: 1, button: 0, clientX: 400, clientY: 200 })
    fireEvent.pointerMove(host, { pointerId: 1, clientX: 460, clientY: 220 })
    fireEvent.pointerUp(host, { pointerId: 1, clientX: 460, clientY: 220 })

    // One call per city cell would mean the memoized world re-rendered.
    expect(cellCenterCalls.mock.calls.length).toBeLessThan(20)
  })
})
