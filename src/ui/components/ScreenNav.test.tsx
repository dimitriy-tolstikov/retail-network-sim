import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderUi } from '@/test/render'
import { ScreenNav } from './ScreenNav'

describe('ScreenNav', () => {
  it('styles inactive tabs as outline buttons so they look clickable', () => {
    renderUi(<ScreenNav active="overview" onChange={vi.fn()} />)

    const active = screen.getByRole('tab', { name: 'Главная' })
    expect(active).toHaveClass('screen-nav-tab', 'screen-nav-tab--active')

    const inactive = screen.getByRole('tab', { name: 'Операции' })
    expect(inactive).toHaveClass('screen-nav-tab')
    expect(inactive).not.toHaveClass('screen-nav-tab--active')
    expect(inactive).toHaveClass('ant-btn-default')
  })

  it('keeps a roving tabIndex: only the active tab is reachable with Tab', () => {
    renderUi(<ScreenNav active="automation" onChange={vi.fn()} />)

    expect(screen.getByRole('tab', { name: 'Автоматика' })).toHaveAttribute('tabindex', '0')
    for (const name of ['Главная', 'Операции', 'Отчёты', 'Развитие', 'Точки', 'Аналитика']) {
      expect(screen.getByRole('tab', { name })).toHaveAttribute('tabindex', '-1')
    }
  })

  it('focuses the active tab when tabbing into the tablist', async () => {
    const { user } = renderUi(<ScreenNav active="totals" onChange={vi.fn()} />)

    await user.tab()

    expect(screen.getByRole('tab', { name: 'Отчёты' })).toHaveFocus()
  })

  it('moves selection and focus with ArrowLeft/ArrowRight and wraps around', async () => {
    const onChange = vi.fn()
    const { user } = renderUi(<ScreenNav active="overview" onChange={onChange} />)

    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenLastCalledWith('operations')
    expect(screen.getByRole('tab', { name: 'Операции' })).toHaveFocus()

    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(onChange).toHaveBeenLastCalledWith('analytics')
    expect(screen.getByRole('tab', { name: 'Аналитика' })).toHaveFocus()
  })

  it('jumps to the first and last tab with Home and End', async () => {
    const onChange = vi.fn()
    const { user } = renderUi(<ScreenNav active="automation" onChange={onChange} />)

    await user.tab()
    await user.keyboard('{End}')
    expect(onChange).toHaveBeenLastCalledWith('analytics')
    expect(screen.getByRole('tab', { name: 'Аналитика' })).toHaveFocus()

    await user.keyboard('{Home}')
    expect(onChange).toHaveBeenLastCalledWith('overview')
    expect(screen.getByRole('tab', { name: 'Главная' })).toHaveFocus()
  })
})
