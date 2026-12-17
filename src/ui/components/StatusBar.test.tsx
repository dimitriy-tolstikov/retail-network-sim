import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { StatusBar } from './StatusBar'

describe('StatusBar', () => {
  it('shows weekday next to the simulation day', () => {
    renderUi(<StatusBar state={createTestSimulation({ day: 1 })} />)

    expect(screen.getByLabelText('День симуляции')).toHaveTextContent('1')
    expect(screen.getByLabelText('День недели')).toHaveTextContent(/понедельник/i)
  })

  it('shows readiness when stage upgrade is available', () => {
    renderUi(<StatusBar state={createTestSimulation({ day: 5 })} />)

    expect(screen.getByLabelText('Индикатор перехода этапа')).toHaveTextContent(/готов/i)
  })

  it('shows preparation progress when upgrade is not yet available', () => {
    renderUi(<StatusBar state={createTestSimulation({ day: 1 })} />)

    expect(screen.getByLabelText('Индикатор перехода этапа')).toHaveTextContent(/подготовка/i)
  })
})
