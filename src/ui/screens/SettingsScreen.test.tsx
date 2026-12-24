import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createScreenProps, createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { SettingsScreen } from './SettingsScreen'

describe('SettingsScreen', () => {
  it('hosts persist controls and an honest AND-logic stage note', () => {
    renderUi(
      <SettingsScreen
        {...createScreenProps({ state: createTestSimulation() })}
        onExport={() => '{}'}
        onImport={() => ({ ok: true })}
        onReset={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: 'Экспорт JSON' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Импорт JSON' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Сбросить состояние' })).toBeInTheDocument()
    expect(screen.getByText(/логика «И»/i)).toBeInTheDocument()
    expect(screen.queryByText(/логика «ИЛИ»/i)).not.toBeInTheDocument()
  })
})
