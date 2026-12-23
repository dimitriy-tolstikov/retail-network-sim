import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { getCityCellKind, getCityMap, type CityCellKind } from '@/domain'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { CityMapDiagram } from './CityMapDiagram'
import { ISO_PLATE_COLORS, isoCenterXY } from './cityMapIsoLayout'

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

function findCellOfKind(
  cityMap: ReturnType<typeof getCityMap>,
  match: (kind: CityCellKind) => boolean,
): { x: number; y: number } {
  for (let y = 0; y < cityMap.height; y += 1) {
    for (let x = 0; x < cityMap.width; x += 1) {
      if (match(getCityCellKind(cityMap, { x, y }))) return { x, y }
    }
  }
  throw new Error('no matching cell')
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

  it('keeps the hover card at a constant offset above the cursor', () => {
    const originalMatchMedia = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: query === '(pointer: fine)',
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia
    try {
      const state = createTestSimulation()
      const cityMap = getCityMap(state)
      renderUi(<CityMapDiagram state={state} />)
      const svg = screen.getByRole('img', {
        name: /изометрическая карта/i,
      }) as unknown as SVGSVGElement
      stubHostRect(svg)

      const hoverTop = (kind: CityCellKind): string => {
        const pos = findCellOfKind(cityMap, (k) => k === kind)
        const hit = svg.querySelector(
          `[data-cell-x="${pos.x}"][data-cell-y="${pos.y}"]`,
        ) as SVGPolygonElement
        fireEvent.mouseMove(hit, { clientX: 100, clientY: 200 })
        return (document.querySelector('.city-map-hover-card') as HTMLElement).style.top
      }

      // A tall residential building and a flat park must place the card equally:
      // the offset is constant, not derived from the hovered building height.
      expect(hoverTop('residential_high')).toBe(hoverTop('park'))
    } finally {
      window.matchMedia = originalMatchMedia
    }
  })

  it('tints buildings in the demand and competition heat layers', async () => {
    const { user } = renderUi(<CityMapDiagram state={createTestSimulation()} />)
    const svg = screen.getByRole('img', { name: /изометрическая карта/i })
    const rgbaPolygons = (): number =>
      Array.from(svg.querySelectorAll('polygon')).filter((p) =>
        p.getAttribute('fill')?.startsWith('rgba'),
      ).length

    const districts = rgbaPolygons()
    await user.click(screen.getByRole('tab', { name: /спрос/i }))
    expect(rgbaPolygons()).toBeGreaterThan(districts)
    await user.click(screen.getByRole('tab', { name: /конкуренция/i }))
    expect(rgbaPolygons()).toBeGreaterThan(districts)
  })

  it('draws heat layers purely by heat color, without district plate colors', async () => {
    const { user } = renderUi(<CityMapDiagram state={createTestSimulation()} />)
    const svg = screen.getByRole('img', { name: /изометрическая карта/i })
    const districtPlates = Object.entries(ISO_PLATE_COLORS)
      .filter(([kind]) => kind !== 'void')
      .map(([, color]) => color)
    const hasDistrictPlate = (): boolean =>
      districtPlates.some((color) => svg.querySelector(`polygon[fill="${color}"]`) != null)

    expect(hasDistrictPlate()).toBe(true)
    await user.click(screen.getByRole('tab', { name: /спрос/i }))
    expect(hasDistrictPlate()).toBe(false)
    await user.click(screen.getByRole('tab', { name: /конкуренция/i }))
    expect(hasDistrictPlate()).toBe(false)
  })

  it('hit-tests the building prism when heights are shown and the tile otherwise', async () => {
    const state = createTestSimulation()
    const cityMap = getCityMap(state)
    const { user } = renderUi(<CityMapDiagram state={state} />)
    const svg = screen.getByRole('img', { name: /изометрическая карта/i })
    // Any cell with a drawn building: residential or commercial.
    const pos = findCellOfKind(
      cityMap,
      (kind) => kind !== 'void' && kind !== 'street' && kind !== 'park',
    )
    const hitPoints = (): number =>
      (
        svg
          .querySelector(`polygon[data-cell-x="${pos.x}"][data-cell-y="${pos.y}"]`)!
          .getAttribute('points') ?? ''
      ).split(' ').length

    expect(hitPoints()).toBe(6) // roof + both walls silhouette
    await user.click(screen.getByRole('checkbox', { name: /высота зданий/i }))
    expect(hitPoints()).toBe(4) // flat tile footprint
  })

  it('zooms the map with the wheel', () => {
    renderUi(<CityMapDiagram state={createTestSimulation()} />)
    const svg = screen.getByRole('img', {
      name: /изометрическая карта/i,
    }) as unknown as SVGSVGElement
    const host = stubHostRect(svg)
    const before = parseViewBox(svg)

    fireEvent.wheel(host, { deltaY: -300, clientX: 400, clientY: 200 })
    expect(parseViewBox(svg).w).toBeLessThan(before.w)
    fireEvent.wheel(host, { deltaY: 300, clientX: 400, clientY: 200 })
    expect(parseViewBox(svg).w).toBeCloseTo(before.w, 5)
  })

  it('zooms with the toolbar buttons', async () => {
    const { user } = renderUi(<CityMapDiagram state={createTestSimulation()} />)
    const svg = screen.getByRole('img', {
      name: /изометрическая карта/i,
    }) as unknown as SVGSVGElement
    stubHostRect(svg)
    const before = parseViewBox(svg)

    await user.click(screen.getByRole('button', { name: /приблизить карту/i }))
    expect(parseViewBox(svg).w).toBeLessThan(before.w)
    await user.click(screen.getByRole('button', { name: /отдалить карту/i }))
    expect(parseViewBox(svg).w).toBeCloseTo(before.w, 5)
  })

  it('draws the player marker above district and competitor labels', () => {
    const state = createTestSimulation()
    const rivalName = getCityMap(state).competitors[0]!.name
    renderUi(<CityMapDiagram state={state} />)
    const svg = screen.getByRole('img', { name: /изометрическая карта/i })
    const texts = Array.from(svg.querySelectorAll('text')).map((el) => el.textContent)

    const youIndex = texts.lastIndexOf('ВЫ')
    const districtIndex = texts.indexOf('Центр')
    const rivalIndex = texts.indexOf(rivalName)

    expect(districtIndex).toBeGreaterThanOrEqual(0)
    expect(rivalIndex).toBeGreaterThanOrEqual(0)
    expect(youIndex).toBeGreaterThan(districtIndex)
    expect(youIndex).toBeGreaterThan(rivalIndex)
  })

  it('renders the player marker bold with a contrast halo', () => {
    renderUi(<CityMapDiagram state={createTestSimulation()} />)
    const svg = screen.getByRole('img', { name: /изометрическая карта/i })
    const you = Array.from(svg.querySelectorAll('text')).find((el) => el.textContent === 'ВЫ')

    expect(you).toBeDefined()
    expect(Number(you!.getAttribute('font-weight'))).toBeGreaterThanOrEqual(800)
    expect(Number(you!.getAttribute('font-size'))).toBeGreaterThanOrEqual(8)
    expect(you!.getAttribute('paint-order')).toBe('stroke')
    expect(you!.getAttribute('stroke')).not.toBe('none')
  })

  it('draws the active-store highlight under the stall kiosk', () => {
    const state = createTestSimulation()
    renderUi(<CityMapDiagram state={state} activeStoreId={state.stores[0]!.id} />)
    const svg = screen.getByRole('img', { name: /изометрическая карта/i })
    const emphasis = svg.querySelector('.iso-cell-emphasis')
    const kiosk = svg.querySelector('.iso-stall-kiosk')

    expect(emphasis).not.toBeNull()
    expect(kiosk).not.toBeNull()
    expect(
      emphasis!.compareDocumentPosition(kiosk!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('draws district labels with a contrast halo', () => {
    renderUi(<CityMapDiagram state={createTestSimulation()} />)
    const svg = screen.getByRole('img', { name: /изометрическая карта/i })
    const label = Array.from(svg.querySelectorAll('text')).find((el) => el.textContent === 'Центр')
    expect(label).toBeDefined()
    expect(label!.getAttribute('paint-order')).toBe('stroke')
    expect(label!.getAttribute('stroke')).not.toBe('none')
    expect(label!.getAttribute('fill')).not.toMatch(/rgba/)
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
      fireEvent.wheel(host, { deltaY: -300, ctrlKey: true, clientX: 400, clientY: 200 })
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

  it('keeps the panned view when the city map object is recreated with the same layout', () => {
    const state = createTestSimulation()
    const { rerender } = renderUi(<CityMapDiagram state={state} />)
    const svg = screen.getByRole('img', {
      name: /изометрическая карта/i,
    }) as unknown as SVGSVGElement
    const host = stubHostRect(svg)
    const initial = parseViewBox(svg)

    fireEvent.pointerDown(host, { pointerId: 1, button: 0, clientX: 400, clientY: 200 })
    fireEvent.pointerMove(host, { pointerId: 1, clientX: 460, clientY: 220 })
    fireEvent.pointerUp(host, { pointerId: 1, clientX: 460, clientY: 220 })
    const panned = parseViewBox(svg)
    expect(panned.x).toBeLessThan(initial.x)

    // Re-renders can rebuild the city map object (HMR, legacy save migration).
    // Identical contents must not throw the user's view away.
    rerender(<CityMapDiagram state={{ ...state, cityMap: { ...getCityMap(state) } }} />)
    expect(parseViewBox(svg).x).toBeCloseTo(panned.x, 5)
    expect(parseViewBox(svg).y).toBeCloseTo(panned.y, 5)
  })

  it('keeps the zoomed view when the city map object is recreated with the same layout', () => {
    const state = createTestSimulation()
    const { rerender } = renderUi(<CityMapDiagram state={state} />)
    const svg = screen.getByRole('img', {
      name: /изометрическая карта/i,
    }) as unknown as SVGSVGElement
    const host = stubHostRect(svg)
    const initial = parseViewBox(svg)

    fireEvent.wheel(host, { deltaY: -300, clientX: 400, clientY: 200 })
    const zoomed = parseViewBox(svg)
    expect(zoomed.w).toBeLessThan(initial.w)

    rerender(<CityMapDiagram state={{ ...state, cityMap: { ...getCityMap(state) } }} />)
    expect(parseViewBox(svg).w).toBeCloseTo(zoomed.w, 5)
    expect(parseViewBox(svg).h).toBeCloseTo(zoomed.h, 5)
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
