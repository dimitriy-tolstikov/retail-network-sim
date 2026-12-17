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
})
