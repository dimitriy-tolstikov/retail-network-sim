import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MAX_NETWORK_STORES, getCityMap } from '@/domain'
import { createScreenProps, createTestSimulation } from '@/test/fixtures'
import { renderUi } from '@/test/render'
import { StoresScreen } from './StoresScreen'

describe('StoresScreen', () => {
  it('lists store points and hides network development outside the network stage', () => {
    renderUi(
      <StoresScreen
        {...createScreenProps({
          state: createTestSimulation({
            stage: 'shop',
            stores: [{ id: 'store-1', name: 'Магазин №1', stockLots: [] }],
          }),
        })}
      />,
    )

    const storesCard = screen.getByText('Ваши точки').closest('.ant-card') as HTMLElement
    expect(within(storesCard).getByText('Магазин №1')).toBeInTheDocument()
    expect(within(storesCard).getByText('без адреса')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Купить помещение / открыть точку' })).toBeNull()
    expect(screen.getByText(/Новые точки и выкуп конкурентов на этапе «Сеть»/)).toBeInTheDocument()
  })

  it('offers opening a new store point on the network stage', async () => {
    const { user } = renderUi(
      <StoresScreen
        {...createScreenProps({
          state: createTestSimulation({
            stage: 'network',
            stores: [{ id: 'store-1', name: 'Магазин №1', stockLots: [] }],
          }),
        })}
      />,
    )

    expect(screen.getByText('Развитие сети')).toBeInTheDocument()
    expect(screen.getByText(`Открыто 1 из ${MAX_NETWORK_STORES} точек.`)).toBeInTheDocument()

    const openButton = screen.getByRole('button', { name: 'Купить помещение / открыть точку' })
    expect(openButton).toBeEnabled()
    await user.click(openButton)

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Сначала выберите клетку на карте.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Подтвердить размещение' })).toBeDisabled()
  })

  it('focuses a store point on the map from the store list', async () => {
    const state = createTestSimulation({
      stage: 'shop',
      stores: [{ id: 'store-1', name: 'Магазин №1', stockLots: [], position: { x: 3, y: 4 } }],
    })
    const setActiveStoreId = vi.fn()
    const { user } = renderUi(
      <StoresScreen
        {...createScreenProps({ state, activeStoreId: 'store-1', setActiveStoreId })}
      />,
    )

    expect(screen.getByText('(3, 4)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'На карте' }))
    expect(setActiveStoreId).toHaveBeenCalledWith('store-1')
  })

  it('hides competitor prices and turnover without intel unlocks', () => {
    const state = createTestSimulation({ stage: 'shop' })
    const rivalName = getCityMap(state).competitors[0]!.name
    renderUi(<StoresScreen {...createScreenProps({ state })} />)

    const rivalsCard = screen.getByText('Конкуренты в городе').closest('.ant-card') as HTMLElement
    expect(within(rivalsCard).getByText(rivalName)).toBeInTheDocument()
    expect(within(rivalsCard).getAllByText(/Данные конкурентов скрыты/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Оценка выручки:/)).toBeNull()
    expect(screen.queryByText(/Средняя цена по каталогу:/)).toBeNull()
  })

  it('shows competitor prices and turnover when intel is unlocked', () => {
    const state = createTestSimulation({
      stage: 'shop',
      automationUnlocks: ['intel-price-monitor', 'intel-turnover-analytics'],
    })
    renderUi(<StoresScreen {...createScreenProps({ state })} />)

    expect(screen.getAllByText(/Оценка выручки:/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Средняя цена по каталогу:/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Данные конкурентов скрыты/)).toBeNull()
  })
})
