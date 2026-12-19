import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { StatusBar } from './StatusBar'

describe('StatusBar', () => {
  it('shows compact global KPIs without weekday or stage progress in the header', () => {
    renderUi(<StatusBar state={createTestSimulation({ day: 1 })} />)

    expect(screen.getByLabelText('День симуляции')).toHaveTextContent('1')
    expect(screen.getByLabelText('Деньги компании')).toBeInTheDocument()
    expect(screen.queryByLabelText('День недели')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Индикатор перехода этапа')).not.toBeInTheDocument()
  })
})
