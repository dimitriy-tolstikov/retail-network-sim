import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderUi } from '@/test/render'
import { HelpScreen } from './HelpScreen'

describe('HelpScreen', () => {
  it('documents warehouse, spoilage, and day cycle', () => {
    renderUi(<HelpScreen />)
    expect(screen.getByText(/Склад и хранение/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Срок годности' })).toBeInTheDocument()
    expect(screen.getByText(/Цикл дня/i)).toBeInTheDocument()
  })

  it('explains that skipped auto-orders are logged with a reason', () => {
    renderUi(<HelpScreen />)
    expect(screen.getByText(/запись автоматизации с причиной/i)).toBeInTheDocument()
    expect(screen.queryByText(/без записи в журнале/i)).not.toBeInTheDocument()
  })

  it('briefly covers inflation, taxes, competition, ABC and the daily budget', () => {
    renderUi(<HelpScreen />)
    expect(screen.getByText(/инфляция/i)).toBeInTheDocument()
    expect(screen.getByText(/пошлина/i)).toBeInTheDocument()
    expect(screen.getByText(/конкуренты и карта города/i)).toBeInTheDocument()
    expect(screen.getByText(/ABC-классы/i)).toBeInTheDocument()
    expect(screen.getByText(/дневной бюджет закупок/i)).toBeInTheDocument()
  })
})
