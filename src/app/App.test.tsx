import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderUi } from '@/test/render'
import { App } from './App'

describe('App', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('mounts the simulator shell with overview and settings tab', async () => {
    const { user } = renderUi(<App />)

    expect(screen.getByRole('heading', { name: 'Retail Network Sim' })).toBeInTheDocument()
    expect(document.querySelector('.ant-layout-header')).toBeNull()
    expect(screen.getByLabelText('Касса магазина')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Обзор' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Операции' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Экспорт JSON' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Настройки' }))
    expect(screen.getByRole('button', { name: 'Экспорт JSON' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Импорт JSON' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Сбросить состояние' })).toBeInTheDocument()
  })

  it('navigates to operations for orders (no manual sale)', async () => {
    const { user } = renderUi(<App />)

    await user.click(screen.getByRole('tab', { name: 'Операции' }))

    expect(screen.getByRole('button', { name: 'Заказать товар' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Продать' })).not.toBeInTheDocument()
  })
})
