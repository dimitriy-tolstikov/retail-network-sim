import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { getCityMap } from '@/domain'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { CityMapDiagram } from './CityMapDiagram'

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
})
