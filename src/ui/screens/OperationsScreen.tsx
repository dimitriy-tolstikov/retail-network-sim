import { Alert, Button, Card, Input, InputNumber, Select, Space, Table, Typography } from 'antd'
import { useMemo, useState } from 'react'
import {
  applyWithdraw,
  cancelPendingOrder,
  formatMoney,
  isPendingOrderEditable,
  placeOrder,
  updatePendingOrderQuantity,
  type SimulationState,
} from '@/domain'
import { createOperationId, OPERATION_LABELS } from '@/ui/constants'
import { groupedInputNumberProps, toInputNumberValue } from '@/ui/numberFormat'
import type { ScreenProps } from './types'

function PendingQuantityEditor({
  quantity,
  onSave,
}: {
  quantity: number
  onSave: (nextQuantity: number) => void
}) {
  const [value, setValue] = useState<number | null>(quantity)

  return (
    <Space size="small" wrap>
      <InputNumber
        min={1}
        size="small"
        value={value}
        onChange={(next) => setValue(toInputNumberValue(next))}
        aria-label="Количество поставки"
        {...groupedInputNumberProps}
      />
      <Button
        size="small"
        disabled={value == null || value === quantity}
        onClick={() => {
          if (value == null) return
          onSave(value)
        }}
      >
        Сохранить количество
      </Button>
    </Space>
  )
}

export function OperationsScreen({ state, runDomainAction }: ScreenProps) {
  const defaultStoreId = state.stores[0]?.id ?? ''
  const defaultProductId = state.catalog[0]?.id ?? ''
  const defaultArriveOnDay = state.day + 1

  const [storeId, setStoreId] = useState(defaultStoreId)
  const [productId, setProductId] = useState(defaultProductId)
  const [quantity, setQuantity] = useState<number | null>(40)
  const [arriveOnDay, setArriveOnDay] = useState<number | null>(defaultArriveOnDay)
  const [withdrawRubles, setWithdrawRubles] = useState<number | null>(10)
  const [filter, setFilter] = useState('')

  const resolvedArriveOnDay =
    arriveOnDay != null && arriveOnDay > state.day ? arriveOnDay : state.day + 1

  const activeStoreId = state.stores.some((store) => store.id === storeId)
    ? storeId
    : defaultStoreId
  const activeProductId = state.catalog.some((product) => product.id === productId)
    ? productId
    : defaultProductId

  const store = state.stores.find((item) => item.id === activeStoreId)
  const product = state.catalog.find((item) => item.id === activeProductId)
  const showStoreSelect = state.stage === 'network' || state.stores.length > 1

  const stockRows = useMemo(() => {
    if (!store) return []
    return state.catalog.map((catalogProduct) => {
      const qty = store.stock.find((item) => item.productId === catalogProduct.id)?.quantity ?? 0
      return {
        key: catalogProduct.id,
        name: catalogProduct.name,
        quantity: qty,
        cost: formatMoney(catalogProduct.costCents),
        price: formatMoney(catalogProduct.priceCents),
      }
    })
  }, [state.catalog, store])

  const pendingRows = useMemo(() => {
    return state.pendingOrders.map((order) => {
      const productName =
        state.catalog.find((entry) => entry.id === order.productId)?.name ?? order.productId
      const storeName =
        state.stores.find((entry) => entry.id === order.storeId)?.name ?? order.storeId
      return {
        key: order.id,
        orderId: order.id,
        store: storeName,
        product: productName,
        quantity: order.quantity,
        cost: formatMoney(order.totalCostCents),
        arriveOnDay: order.arriveOnDay,
        editable: isPendingOrderEditable(state, order),
      }
    })
  }, [state])

  const operationRows = useMemo(() => {
    const storeName = (id: string) => state.stores.find((item) => item.id === id)?.name ?? id

    return [...state.operations].reverse().map((operation) => {
      const relatedProduct =
        'productId' in operation
          ? state.catalog.find((entry) => entry.id === operation.productId)?.name
          : undefined

      let moneyImpact = '—'
      let quantityValue: number | string = '—'

      if (operation.type === 'order') {
        moneyImpact = `−${formatMoney(operation.totalCostCents)}`
        quantityValue = operation.quantity
      } else if (operation.type === 'supply') {
        moneyImpact = 'прибытие'
        quantityValue = operation.quantity
      } else if (operation.type === 'sale') {
        moneyImpact = `+${formatMoney(operation.totalRevenueCents)}`
        quantityValue = operation.quantity
      } else if (operation.type === 'withdraw') {
        moneyImpact = `−${formatMoney(operation.amountCents)} (владелец)`
      } else if (operation.type === 'rent') {
        moneyImpact = `−${formatMoney(operation.amountCents)}`
      } else if (operation.type === 'upgrade' || operation.type === 'register') {
        moneyImpact = `−${formatMoney(operation.amountCents)}`
      } else if (operation.type === 'automation') {
        moneyImpact = operation.description
      }

      return {
        key: operation.id,
        type: OPERATION_LABELS[operation.type],
        store: storeName(operation.storeId),
        product: relatedProduct ?? '—',
        quantity: quantityValue,
        moneyImpact,
        searchBlob: [
          OPERATION_LABELS[operation.type],
          storeName(operation.storeId),
          relatedProduct ?? '',
          operation.type === 'automation' ||
          operation.type === 'rent' ||
          operation.type === 'upgrade' ||
          operation.type === 'register'
            ? operation.description
            : '',
        ]
          .join(' ')
          .toLowerCase(),
      }
    })
  }, [state.catalog, state.operations, state.stores])

  const filteredOperations = useMemo(() => {
    const query = filter.trim().toLowerCase()
    if (!query) return operationRows
    return operationRows.filter((row) => row.searchBlob.includes(query))
  }, [filter, operationRows])

  function handleOrder(): void {
    if (!store || !product || quantity == null) return
    runDomainAction((current) =>
      placeOrder(current, {
        storeId: store.id,
        productId: product.id,
        quantity,
        arriveOnDay: resolvedArriveOnDay,
        at: new Date().toISOString(),
        operationId: createOperationId(),
        orderId: createOperationId(),
      }),
    )
  }

  function handleWithdraw(): void {
    if (!store || withdrawRubles == null) return
    const amountCents = Math.round(withdrawRubles * 100)
    runDomainAction((current: SimulationState) =>
      applyWithdraw(current, {
        storeId: store.id,
        amountCents,
        at: new Date().toISOString(),
        operationId: createOperationId(),
      }),
    )
  }

  function handleSavePendingQuantity(orderId: string, nextQuantity: number): void {
    runDomainAction((current) =>
      updatePendingOrderQuantity(current, {
        pendingOrderId: orderId,
        quantity: nextQuantity,
        at: new Date().toISOString(),
        operationId: createOperationId(),
      }),
    )
  }

  function handleCancelPending(orderId: string): void {
    runDomainAction((current) => cancelPendingOrder(current, { pendingOrderId: orderId }))
  }

  if (!store || !product) {
    return <Alert type="error" title="Не удалось загрузить состояние симулятора" showIcon />
  }

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Card title="Заказы и касса" size="small">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Заказ списывает деньги сразу; товар прибывает в выбранный симулированный день (по
          умолчанию — завтра). Повторный заказ того же товара в тот же магазин увеличивает уже
          ожидающую поставку. Продажи выполняются только через симуляцию дней по спросу.
        </Typography.Paragraph>
        <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
          <Space wrap>
            {showStoreSelect ? (
              <Space size={4}>
                <Typography.Text>Магазин</Typography.Text>
                <Select
                  aria-label="Магазин"
                  value={activeStoreId}
                  onChange={setStoreId}
                  style={{ minWidth: 160 }}
                  options={state.stores.map((item) => ({
                    value: item.id,
                    label: item.name,
                  }))}
                />
              </Space>
            ) : null}
            <Space size={4}>
              <Typography.Text>Товар</Typography.Text>
              <Select
                aria-label="Товар"
                value={activeProductId}
                onChange={setProductId}
                style={{ minWidth: 160 }}
                options={state.catalog.map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
              />
            </Space>
            <InputNumber
              min={1}
              value={quantity}
              onChange={(value) => setQuantity(toInputNumberValue(value))}
              aria-label="Количество"
              {...groupedInputNumberProps}
            />
            <Space size={4}>
              <Typography.Text>День прибытия</Typography.Text>
              <InputNumber
                min={state.day + 1}
                value={resolvedArriveOnDay}
                onChange={(value) => setArriveOnDay(toInputNumberValue(value))}
                aria-label="День прибытия"
                {...groupedInputNumberProps}
              />
            </Space>
            <Button type="primary" onClick={handleOrder}>
              Заказать товар
            </Button>
          </Space>

          <Space wrap>
            <InputNumber
              min={0.01}
              step={1}
              value={withdrawRubles}
              onChange={(value) => setWithdrawRubles(toInputNumberValue(value))}
              aria-label="Сумма вывода"
              {...groupedInputNumberProps}
            />
            <Typography.Text type="secondary">₽</Typography.Text>
            <Button onClick={handleWithdraw}>Вывести средства</Button>
          </Space>
        </Space>
      </Card>

      <Card title="Ожидают поставки" size="small">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Пока не нажат «следующий день» после оформления, количество можно изменить или отменить
          поставку с возвратом денег в кассу.
        </Typography.Paragraph>
        <Table
          size="small"
          pagination={false}
          locale={{ emptyText: 'Нет ожидающих заказов' }}
          dataSource={pendingRows}
          columns={[
            { title: 'Магазин', dataIndex: 'store', key: 'store' },
            { title: 'Товар', dataIndex: 'product', key: 'product' },
            {
              title: 'Кол-во',
              key: 'quantity',
              render: (_, row) =>
                row.editable ? (
                  <PendingQuantityEditor
                    key={`${row.orderId}-${row.quantity}`}
                    quantity={row.quantity}
                    onSave={(nextQuantity) => handleSavePendingQuantity(row.orderId, nextQuantity)}
                  />
                ) : (
                  row.quantity
                ),
            },
            { title: 'Оплачено', dataIndex: 'cost', key: 'cost' },
            { title: 'День прибытия', dataIndex: 'arriveOnDay', key: 'arriveOnDay' },
            {
              title: 'Действия',
              key: 'actions',
              render: (_, row) =>
                row.editable ? (
                  <Button size="small" danger onClick={() => handleCancelPending(row.orderId)}>
                    Отменить поставку
                  </Button>
                ) : (
                  <Typography.Text type="secondary">ожидает прибытия</Typography.Text>
                ),
            },
          ]}
          components={{
            table: (props) => <table {...props} aria-label="Ожидающие заказы" />,
          }}
        />
      </Card>

      <Card title="Остатки" size="small">
        <Table
          size="small"
          pagination={false}
          locale={{ emptyText: 'Остатков пока нет' }}
          dataSource={stockRows}
          columns={[
            { title: 'Товар', dataIndex: 'name', key: 'name' },
            { title: 'Количество', dataIndex: 'quantity', key: 'quantity' },
            { title: 'Закупка', dataIndex: 'cost', key: 'cost' },
            { title: 'Цена', dataIndex: 'price', key: 'price' },
          ]}
          components={{
            table: (props) => <table {...props} aria-label="Остатки" />,
          }}
        />
      </Card>

      <Card
        title="История операций"
        size="small"
        extra={
          <Input.Search
            allowClear
            placeholder="Поиск: тип, магазин, товар"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            aria-label="Фильтр операций"
            style={{ maxWidth: 280 }}
          />
        }
      >
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Расходы кассы на закупки отражаются в заказах; поставка — только прибытие товара. Аренда и
          продажи появляются при симуляции дней.
        </Typography.Paragraph>
        <Table
          size="small"
          pagination={{
            defaultPageSize: 10,
            showSizeChanger: true,
            hideOnSinglePage: true,
          }}
          locale={{ emptyText: 'Операций пока нет' }}
          dataSource={filteredOperations}
          columns={[
            { title: 'Тип', dataIndex: 'type', key: 'type' },
            { title: 'Магазин', dataIndex: 'store', key: 'store' },
            { title: 'Товар', dataIndex: 'product', key: 'product' },
            { title: 'Количество', dataIndex: 'quantity', key: 'quantity' },
            { title: 'Деньги', dataIndex: 'moneyImpact', key: 'moneyImpact' },
          ]}
          components={{
            table: (props) => <table {...props} aria-label="Операции" />,
          }}
        />
      </Card>
    </Space>
  )
}
