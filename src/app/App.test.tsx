import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderUi } from '@/test/render'
import { App } from './App'

describe('App', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('shows the boot loader, then mounts the simulator shell with main nav and settings gear', async () => {
    const { user } = renderUi(<App />)

    expect(screen.getByRole('status', { name: 'Загрузка симулятора' })).toBeInTheDocument()
    expect(
      await screen.findByRole('heading', { name: 'Симулятор розничной сети' }),
    ).toBeInTheDocument()
    expect(document.querySelector('.ant-layout-header')).toBeNull()
    expect(screen.getByLabelText('Деньги компании')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Главная' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Операции' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Экспорт JSON' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Настройки' }))
    expect(screen.getByRole('button', { name: 'Экспорт JSON' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Импорт JSON' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Сбросить состояние' })).toBeInTheDocument()
  })

  it('navigates to operations for orders (no manual sale)', async () => {
    const { user } = renderUi(<App />)

    await user.click(await screen.findByRole('tab', { name: 'Операции' }))

    expect(screen.getByRole('button', { name: 'Заказать товар' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Продать' })).not.toBeInTheDocument()
  })
})
