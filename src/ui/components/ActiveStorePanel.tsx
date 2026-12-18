import { Card, Col, Row, Statistic, Table, Typography } from 'antd'
import { useMemo } from 'react'
import { formatInteger, formatMoney, type SimulationState } from '@/domain'

export interface ActiveStorePanelProps {
  state: SimulationState
  storeId: string
}

export function ActiveStorePanel({ state, storeId }: ActiveStorePanelProps) {
  const store = state.stores.find((item) => item.id === storeId)

  const stockRows = useMemo(() => {
    if (!store) return []
    return state.catalog.map((product) => {
      const quantity = store.stock.find((item) => item.productId === product.id)?.quantity ?? 0
      return {
        key: product.id,
        name: product.name,
        quantity: formatInteger(quantity),
      }
    })
  }, [state.catalog, store])

  const pendingForStore = useMemo(
    () => state.pendingOrders.filter((order) => order.storeId === storeId).length,
    [state.pendingOrders, storeId],
  )

  const stockTotal = useMemo(
    () => store?.stock.reduce((sum, item) => sum + item.quantity, 0) ?? 0,
    [store],
  )

  if (!store) {
    return (
      <Card size="small" title="Точка">
        <Typography.Text type="secondary">Магазин не найден</Typography.Text>
      </Card>
    )
  }

  return (
    <Card size="small" title={`Точка: ${store.name}`}>
      <Row gutter={[16, 16]} style={{ marginBottom: 12 }}>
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
        <Col xs={24} sm={8}>
          <Statistic
            title="Деньги компании"
            valueRender={() => formatMoney(state.companyCashCents)}
          />
        </Col>
      </Row>
      <Table
        size="small"
        pagination={false}
        dataSource={stockRows}
        locale={{ emptyText: 'Нет товаров в каталоге' }}
        columns={[
          { title: 'Товар', dataIndex: 'name', key: 'name' },
          { title: 'На складе', dataIndex: 'quantity', key: 'quantity' },
        ]}
        components={{
          table: (props) => <table {...props} aria-label={`Остатки точки ${store.name}`} />,
        }}
      />
    </Card>
  )
}
