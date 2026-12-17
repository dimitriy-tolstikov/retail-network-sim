import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { SettingsScreen } from './SettingsScreen'

describe('SettingsScreen', () => {
  it('hosts persist controls and stage OR-logic note', () => {
    renderUi(
      <SettingsScreen
        state={createTestSimulation()}
        runDomainAction={vi.fn()}
        onNavigate={vi.fn()}
        onExport={() => '{}'}
        onImport={vi.fn()}
        onReset={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: 'Экспорт JSON' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Импорт JSON' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Сбросить состояние' })).toBeInTheDocument()
    expect(screen.getByText(/логика «ИЛИ»/i)).toBeInTheDocument()
  })
})
