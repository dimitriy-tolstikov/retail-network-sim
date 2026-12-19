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
})
