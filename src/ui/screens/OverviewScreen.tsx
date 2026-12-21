import { Alert, Card, Space, Typography } from 'antd'
import { useMemo } from 'react'
import { formatInteger, getProductStockQuantity } from '@/domain'
import { LOW_STOCK_THRESHOLD } from '@/ui/constants'
import { ActiveStorePanel } from '@/ui/components/ActiveStorePanel'
import { CityMapDiagram } from '@/ui/components/CityMapDiagram'
import { OwnerWithdrawPanel } from '@/ui/components/OwnerWithdrawPanel'
import { StageSchemeDiagram } from '@/ui/components/StageSchemeDiagram'
import type { ScreenProps } from './types'

export function OverviewScreen({
  state,
  activeStoreId,
  runDomainAction,
  setActiveStoreId,
}: ScreenProps) {
  const stockAlerts = useMemo(() => {
    const alerts: string[] = []
    for (const store of state.stores) {
      for (const product of state.catalog) {
        const quantity = getProductStockQuantity(store, product.id)
        if (quantity === 0 || quantity >= LOW_STOCK_THRESHOLD) continue
        alerts.push(`${store.name}: «${product.name}» — ${formatInteger(quantity)} шт.`)
      }
    }
    return alerts
  }, [state.catalog, state.stores])

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      {stockAlerts.length > 0 ? (
        <Alert
          type="warning"
          showIcon
          title="Низкие остатки"
          description={
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {stockAlerts.slice(0, 8).map((alert) => (
                <li key={alert}>{alert}</li>
              ))}
            </ul>
          }
        />
      ) : null}

      <Card
        size="small"
        title="Карта города"
        extra={
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Плотность жителей и конкуренция задают спрос
          </Typography.Text>
        }
      >
        <CityMapDiagram
          state={state}
          mode="view"
          activeStoreId={activeStoreId}
          onActiveStoreSelect={setActiveStoreId}
        />
      </Card>

      <ActiveStorePanel state={state} storeId={activeStoreId} />

      <OwnerWithdrawPanel
        state={state}
        runDomainAction={runDomainAction}
        activeStoreId={activeStoreId}
      />

      <Card title="Топология сети" size="small">
        <StageSchemeDiagram state={state} activeStoreId={activeStoreId} />
      </Card>
    </Space>
  )
}
