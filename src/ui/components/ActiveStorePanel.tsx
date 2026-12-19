import { Card, Col, Row, Statistic, Typography } from 'antd'
import { useMemo } from 'react'
import {
  formatInteger,
  getProductStockQuantity,
  getStoreTotalStockUnits,
  getWarehouseCapacityUnits,
  warehouseStorageFeeCents,
  type SimulationState,
} from '@/domain'
import { DataTable } from '@/ui/components/DataTable'
import { LOW_STOCK_THRESHOLD } from '@/ui/constants'

export interface ActiveStorePanelProps {
  state: SimulationState
  storeId: string
}

export function ActiveStorePanel({ state, storeId }: ActiveStorePanelProps) {
  const store = state.stores.find((item) => item.id === storeId)

  const stockRows = useMemo(() => {
    if (!store) return []
    return state.catalog.map((product) => {
      const quantity = getProductStockQuantity(store, product.id)
      const shelf =
        product.shelfLifeDays !== undefined && product.shelfLifeDays > 0
          ? `${product.shelfLifeDays} дн.`
          : '—'
      return {
        key: product.id,
        name: product.name,
        quantity: formatInteger(quantity),
        shelfLife: shelf,
      }
    })
  }, [state.catalog, store])

  const pendingForStore = useMemo(
    () => state.pendingOrders.filter((order) => order.storeId === storeId).length,
    [state.pendingOrders, storeId],
  )

  const stockTotal = useMemo(() => (store ? getStoreTotalStockUnits(store) : 0), [store])

  const capacity = getWarehouseCapacityUnits(state.stage)
  const overCapacity = stockTotal > capacity
  const dailyStorageFee = warehouseStorageFeeCents(state.stage, stockTotal)

  const lowStockPositions = useMemo(() => {
    if (!store) return 0
    return state.catalog.filter(
      (product) => getProductStockQuantity(store, product.id) < LOW_STOCK_THRESHOLD,
    ).length
  }, [state.catalog, store])

  if (!store) {
    return (
      <Card size="small" title="Точка" className="overview-store-card">
        <Typography.Text type="secondary">Магазин не найден</Typography.Text>
      </Card>
    )
  }

  return (
    <Card size="small" title={`Точка: ${store.name}`} className="overview-store-card">
      <Row gutter={[20, 16]} className="store-metrics" style={{ marginBottom: 16 }}>
        <Col xs={12} sm={8}>
          <Statistic title="Остаток, шт." valueRender={() => formatInteger(stockTotal)} />
        </Col>
        <Col xs={12} sm={8}>
          <Statistic
            title="В пути"
            valueRender={() => formatInteger(pendingForStore)}
            suffix="заказ."
          />
        </Col>
        <Col xs={12} sm={6}>
          <div aria-label={`Низкий остаток на точке ${store.name}`}>
            <Statistic
              title="Низкий остаток"
              valueRender={() => formatInteger(lowStockPositions)}
              suffix="поз."
            />
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <Statistic
            title="Ёмкость склада"
            valueRender={() => `${formatInteger(stockTotal)} / ${formatInteger(capacity)}`}
          />
          <Typography.Text type={overCapacity ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>
            Хранение: {(dailyStorageFee / 100).toLocaleString('ru-RU')} ₽/день
            {overCapacity ? ' (×3 за переполнение)' : ''}
          </Typography.Text>
        </Col>
      </Row>
      <DataTable
        size="small"
        minScrollWidth={280}
        tableAriaLabel={`Остатки точки ${store.name}`}
        pagination={false}
        dataSource={stockRows}
        locale={{ emptyText: 'Нет товаров в каталоге' }}
        columns={[
          { title: 'Товар', dataIndex: 'name', key: 'name', ellipsis: true },
          { title: 'На складе', dataIndex: 'quantity', key: 'quantity', width: 96 },
          { title: 'Срок годн.', dataIndex: 'shelfLife', key: 'shelfLife', width: 88 },
        ]}
      />
    </Card>
  )
}
