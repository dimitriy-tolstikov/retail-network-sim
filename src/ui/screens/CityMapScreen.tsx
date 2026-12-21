import { LockOutlined } from '@ant-design/icons'
import { Button, Card, List, Space, Tag, Typography } from 'antd'
import { useMemo, useState } from 'react'
import {
  COMPETITOR_INFLUENCE_RADIUS,
  formatMoney,
  getCityMap,
  getProximityDemandFactor,
  isUnlockGrantedForIntel,
  MAX_NETWORK_STORES,
  openNetworkStoreAt,
  type SimulationState,
  type StorePlacement,
} from '@/domain'
import { createOperationId } from '@/ui/constants'
import { CityMapDiagram } from '@/ui/components/CityMapDiagram'
import {
  StorePlacementModal,
  type StorePlacementModalPurpose,
} from '@/ui/components/StorePlacementModal'
import type { ScreenProps } from './types'

export function CityMapScreen({ state, runDomainAction, activeStoreId }: ScreenProps) {
  const cityMap = getCityMap(state)
  const [placementOpen, setPlacementOpen] = useState(false)
  const showPrices = isUnlockGrantedForIntel(state, 'prices')
  const showTurnover = isUnlockGrantedForIntel(state, 'turnover')

  const storeSummaries = useMemo(
    () =>
      state.stores.map((store) => ({
        store,
        factor: store.position ? getProximityDemandFactor(state, store) : null,
      })),
    [state],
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
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Карта города: позиции ваших точек и конкурентов влияют на локальный спрос. Радиус влияния
        конкурентов — до {COMPETITOR_INFLUENCE_RADIUS} клеток.
      </Typography.Paragraph>

      <CityMapDiagram state={state} mode="view" activeStoreId={activeStoreId} />

      {state.stage === 'network' ? (
        <Card size="small" title="Развитие сети">
          <Space wrap>
            <Typography.Text>
              Открыто {state.stores.length} из {MAX_NETWORK_STORES} точек.
            </Typography.Text>
            <Button type="primary" disabled={!canOpenStore} onClick={() => setPlacementOpen(true)}>
              Открыть точку на карте
            </Button>
          </Space>
        </Card>
      ) : (
        <Card size="small">
          <Typography.Text type="secondary">
            Полное управление сетью на карте доступно на этапе «Сеть». Сейчас карта показывает
            конкурентную среду для планирования.
          </Typography.Text>
        </Card>
      )}

      <Card size="small" title="Ваши точки на карте">
        <List
          size="small"
          dataSource={storeSummaries}
          locale={{ emptyText: 'Нет размещённых точек — выберите адрес при переходе этапа.' }}
          renderItem={({ store, factor }) => (
            <List.Item>
              <Space wrap>
                <strong>{store.name}</strong>
                {store.position ? (
                  <Tag>
                    ({store.position.x}, {store.position.y})
                  </Tag>
                ) : (
                  <Tag color="default">без координат</Tag>
                )}
                {factor != null ? <span>спрос ×{factor.toFixed(2)}</span> : null}
              </Space>
            </List.Item>
          )}
        />
      </Card>

      <Card size="small" title="Конкуренты">
        <List
          size="small"
          dataSource={cityMap.competitors}
          locale={{ emptyText: 'На карте нет активных конкурентов.' }}
          renderItem={(rival) => (
            <List.Item>
              <Space orientation="vertical" size={2} style={{ width: '100%' }}>
                <Space wrap>
                  <strong>{rival.name}</strong>
                  <Tag color="red">{rival.brand}</Tag>
                  <Tag>
                    ({rival.position.x}, {rival.position.y})
                  </Tag>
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
