import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderUi } from '@/test/render'
import { AppChrome } from './AppChrome'

describe('AppChrome', () => {
  it('exposes chrome slots for responsive title/actions/nav layout', () => {
    renderUi(
      <AppChrome
        activeScreen="overview"
        onNavigate={vi.fn()}
        adaptationSummary="×1.40–×2.00"
        onOpenAdaptation={vi.fn()}
        onOpenSettings={vi.fn()}
        onOpenHelp={vi.fn()}
        metrics={<div>metrics</div>}
        simulation={<div>simulation</div>}
      >
        <div>content</div>
      </AppChrome>,
    )

    const header = screen.getByRole('banner')
    expect(header).toHaveClass('app-chrome-header')
    expect(header.querySelector('.app-chrome-title')).not.toBeNull()
    expect(header.querySelector('.app-chrome-actions')).not.toBeNull()
    expect(header.querySelector('.app-chrome-nav')).not.toBeNull()
    expect(header.querySelector('.app-chrome-strip')).not.toBeNull()
    expect(screen.getByText('simulation')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Симулятор розничной сети' })).toBeInTheDocument()
    expect(screen.getByRole('tablist', { name: 'Навигация по экранам' })).toBeInTheDocument()
  })

  it('marks adaptation coefficients so they can collapse on narrow screens', () => {
    renderUi(
      <AppChrome
        activeScreen="overview"
        onNavigate={vi.fn()}
        adaptationSummary="×1.40–×2.00"
        onOpenAdaptation={vi.fn()}
        onOpenSettings={vi.fn()}
        onOpenHelp={vi.fn()}
        metrics={null}
        simulation={null}
      >
        null
      </AppChrome>,
    )

    const summary = screen.getByText('×1.40–×2.00')
    expect(summary).toHaveClass('adaptation-summary')
    expect(screen.getByRole('button', { name: /Адаптация/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Справка' })).toBeInTheDocument()
  })
})
