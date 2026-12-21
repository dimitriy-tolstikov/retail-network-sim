import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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
})
