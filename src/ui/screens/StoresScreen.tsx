import { LockOutlined } from '@ant-design/icons'
import { Button, Card, List, Space, Tag, Typography } from 'antd'
import { useMemo, useRef, useState } from 'react'
import {
  CITY_CELL_LABELS,
  COMPETITOR_INFLUENCE_RADIUS,
  formatMoney,
  getCityCellKind,
  getCityMap,
  getProximityDemandFactor,
  isUnlockGrantedForIntel,
  MAX_NETWORK_STORES,
  openNetworkStoreAt,
  type SimulationState,
  type StorePlacement,
} from '@/domain'
import { createOperationId } from '@/ui/constants'
import { StorePointSelector } from '@/ui/components/StorePointSelector'
import { CityMapDiagram, type CityMapDiagramHandle } from '@/ui/components/CityMapDiagram'
import {
  StorePlacementModal,
  type StorePlacementModalPurpose,
} from '@/ui/components/StorePlacementModal'
import type { ScreenProps } from './types'

export function StoresScreen({
  state,
  runDomainAction,
  activeStoreId,
  setActiveStoreId,
}: ScreenProps) {
  const cityMap = getCityMap(state)
  const mapRef = useRef<CityMapDiagramHandle>(null)
  const [placementOpen, setPlacementOpen] = useState(false)
  const showPrices = isUnlockGrantedForIntel(state, 'prices')
  const showTurnover = isUnlockGrantedForIntel(state, 'turnover')

  const storeSummaries = useMemo(
    () =>
      state.stores.map((store) => ({
        store,
        factor: store.position ? getProximityDemandFactor(state, store) : null,
        district:
          store.position != null
            ? CITY_CELL_LABELS[getCityCellKind(cityMap, store.position)]
            : null,
      })),
    [state, cityMap],
  )

  const placementPurpose: StorePlacementModalPurpose = { kind: 'network-open' }

  const canOpenStore = state.stage === 'network' && state.stores.length < MAX_NETWORK_STORES

  function handleOpenStore(placement: StorePlacement): void {
    runDomainAction((current: SimulationState) =>
      openNetworkStoreAt(current, {
        position: placement.position,
        mode: placement.mode,
        competitorId: placement.competitorId,
        at: new Date().toISOString(),
        operationId: createOperationId(),
      }),
    )
    setPlacementOpen(false)
  }

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <StorePointSelector state={state} value={activeStoreId} onChange={setActiveStoreId} />

      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Управление точками сети: адрес на карте города (см. главный экран), локальный спрос и
        конкуренты в радиусе до {COMPETITOR_INFLUENCE_RADIUS} кварталов.
      </Typography.Paragraph>

      {state.stage === 'network' ? (
        <Card size="small" title="Развитие сети">
          <Space wrap>
            <Typography.Text>
              Открыто {state.stores.length} из {MAX_NETWORK_STORES} точек.
            </Typography.Text>
            <Button type="primary" disabled={!canOpenStore} onClick={() => setPlacementOpen(true)}>
              Купить помещение / открыть точку
            </Button>
          </Space>
        </Card>
      ) : (
        <Card size="small">
          <Typography.Text type="secondary">
            Новые точки и выкуп конкурентов на этапе «Сеть». Адрес первого магазина выбирается при
            переходе с ларька.
          </Typography.Text>
        </Card>
      )}

      <Card size="small" title="Карта точек">
        <CityMapDiagram
          ref={mapRef}
          state={state}
          mode="view"
          compact
          activeStoreId={activeStoreId}
          onActiveStoreSelect={setActiveStoreId}
        />
      </Card>

      <Card size="small" title="Ваши точки">
        <List
          size="small"
          dataSource={storeSummaries}
          locale={{ emptyText: 'Нет точек — откройте магазин на карте при смене этапа.' }}
          renderItem={({ store, factor, district }) => (
            <List.Item
              actions={
                store.position
                  ? [
                      <Button
                        key="focus"
                        type="link"
                        size="small"
                        onClick={() => {
                          setActiveStoreId(store.id)
                          mapRef.current?.focusOnStore(store.id)
                        }}
                      >
                        На карте
                      </Button>,
                    ]
                  : undefined
              }
            >
              <Space wrap>
                <strong>{store.name}</strong>
                {store.position ? (
                  <>
                    <Tag>
                      ({store.position.x}, {store.position.y})
                    </Tag>
                    {district ? <Tag color="blue">{district}</Tag> : null}
                  </>
                ) : (
                  <Tag color="default">без адреса</Tag>
                )}
                {factor != null ? <span>спрос ×{factor.toFixed(2)}</span> : null}
              </Space>
            </List.Item>
          )}
        />
      </Card>

      <Card size="small" title="Конкуренты в городе">
        <List
          size="small"
          dataSource={cityMap.competitors}
          locale={{ emptyText: 'Активных конкурентов нет.' }}
          renderItem={(rival) => (
            <List.Item>
              <Space orientation="vertical" size={2} style={{ width: '100%' }}>
                <Space wrap>
                  <strong>{rival.name}</strong>
                  <Tag color="red">{rival.brand}</Tag>
                  <Tag>
                    ({rival.position.x}, {rival.position.y})
                  </Tag>
                  <Tag>{CITY_CELL_LABELS[getCityCellKind(cityMap, rival.position)]}</Tag>
                </Space>
                {showPrices || showTurnover ? (
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {showTurnover ? (
                      <>Оценка выручки: {formatMoney(rival.estimatedDailyRevenueCents)}/день</>
                    ) : null}
                    {showPrices && showTurnover ? ' · ' : null}
                    {showPrices ? (
                      <>
                        Средняя цена по каталогу:{' '}
                        {formatMoney(
                          Math.round(
                            state.catalog.reduce(
                              (s, p) => s + (rival.priceCents[p.id] ?? p.priceCents),
                              0,
                            ) / Math.max(state.catalog.length, 1),
                          ),
                        )}
                      </>
                    ) : null}
                  </Typography.Text>
                ) : (
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    <LockOutlined /> Данные конкурентов скрыты — разблокируйте модули разведки.
                  </Typography.Text>
                )}
              </Space>
            </List.Item>
          )}
        />
      </Card>

      <StorePlacementModal
        open={placementOpen}
        onCancel={() => setPlacementOpen(false)}
        state={state}
        purpose={placementPurpose}
        onConfirm={handleOpenStore}
      />
    </Space>
  )
}
