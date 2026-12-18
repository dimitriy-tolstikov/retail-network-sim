import { Alert, Card, Space } from 'antd'
import { useMemo } from 'react'
import { formatInteger } from '@/domain'
import { LOW_STOCK_THRESHOLD } from '@/ui/constants'
import { ActiveStorePanel } from '@/ui/components/ActiveStorePanel'
import { StageSchemeDiagram } from '@/ui/components/StageSchemeDiagram'
import type { ScreenProps } from './types'

export function OverviewScreen({ state, activeStoreId }: ScreenProps) {
  const stockAlerts = useMemo(() => {
    const alerts: string[] = []
    for (const store of state.stores) {
      for (const item of store.stock) {
        if (item.quantity >= LOW_STOCK_THRESHOLD) continue
        const product = state.catalog.find((entry) => entry.id === item.productId)
        alerts.push(
          `${store.name}: «${product?.name ?? item.productId}» — ${formatInteger(item.quantity)} шт.`,
        )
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
      ) : (
        <Alert type="success" showIcon title="Критичных остатков нет" />
      )}

      <ActiveStorePanel state={state} storeId={activeStoreId} />

      <Card title="Топология сети" size="small">
        <StageSchemeDiagram state={state} activeStoreId={activeStoreId} />
      </Card>
    </Space>
  )
}
