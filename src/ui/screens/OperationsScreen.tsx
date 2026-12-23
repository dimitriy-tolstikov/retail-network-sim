import { Alert, Button, Card, Checkbox, Input, InputNumber, Select, Space, Typography } from 'antd'
import { useMemo, useState } from 'react'
import {
  cancelPendingOrder,
  formatInteger,
  formatMoney,
  getProductStockQuantity,
  isPendingOrderEditable,
  isPendingQuantityChangeAffordable,
  placeOrder,
  updateCatalogProduct,
  updatePendingOrderQuantity,
  type Operation,
} from '@/domain'
import { DataTable } from '@/ui/components/DataTable'
import { createOperationId, LOW_STOCK_THRESHOLD, OPERATION_LABELS } from '@/ui/constants'
import { formatOperationDateTime } from '@/ui/formatDateTime'
import {
  formatGroupedInputValue,
  groupedInputNumberProps,
  toInputNumberValue,
} from '@/ui/numberFormat'
import type { ScreenProps } from './types'

function centsToRubles(cents: number): number {
  return cents / 100
}

function rublesToCents(rubles: number | null): number | undefined {
  if (rubles === null || !Number.isFinite(rubles)) return undefined
  return Math.round(rubles * 100)
}

/** Grouped price display with a fraction padded to kopecks: 100,2 → 100,20. */
function formatPriceInput(value: string | number | undefined): string {
  const grouped = formatGroupedInputValue(value)
  const [integerPart, fractionPart] = grouped.split(',')
  if (fractionPart === undefined || fractionPart === '') return grouped
  return `${integerPart},${fractionPart.padEnd(2, '0').slice(0, 2)}`
}

const OPERATION_LABEL_BY_TYPE = OPERATION_LABELS as Record<string, string | undefined>

function operationTypeLabel(type: string): string {
  return OPERATION_LABEL_BY_TYPE[type] ?? `Операция (${type})`
}

/** Signed stock change caused by an operation; null when it does not touch stock. */
function stockDeltaOf(operation: Operation): number | null {
  switch (operation.type) {
    case 'order':
      // Paid now, but the goods arrive later through a supply operation.
      return 0
    case 'supply':
      return operation.quantity
    case 'sale':
    case 'writeoff':
      return -operation.quantity
    default:
      return null
  }
}

function formatStockDelta(delta: number): string {
  if (delta > 0) return `+${formatInteger(delta)}`
  if (delta < 0) return `−${formatInteger(-delta)}`
  return '0'
}

function operationQuantity(operation: Operation): number | string {
  switch (operation.type) {
    case 'order':
    case 'supply':
    case 'sale':
    case 'writeoff':
      return formatInteger(operation.quantity)
    default: {
      const loose = operation as unknown as { quantity?: unknown }
      return typeof loose.quantity === 'number' ? formatInteger(loose.quantity) : '—'
    }
  }
}

function operationMoneyImpact(operation: Operation): string {
  switch (operation.type) {
    case 'order':
      return `−${formatMoney(operation.totalCostCents)}`
    case 'supply':
      return 'прибытие'
    case 'sale':
      return `+${formatMoney(operation.totalRevenueCents)}`
    case 'withdraw':
      return `−${formatMoney(operation.amountCents)} (владелец)`
    case 'rent':
    case 'storage':
      return `−${formatMoney(operation.amountCents)}`
    case 'writeoff':
      return operation.description
    case 'upgrade':
    case 'register':
    case 'store_open':
    case 'automation_unlock':
      return `−${formatMoney(operation.amountCents)}`
    case 'automation':
      return operation.description
    default: {
      // Unknown/new operation types (for example debug_grant) degrade gracefully.
      const loose = operation as unknown as { amountCents?: unknown; description?: unknown }
      if (typeof loose.amountCents === 'number') {
        return loose.amountCents < 0
          ? `−${formatMoney(-loose.amountCents)}`
          : `+${formatMoney(loose.amountCents)}`
      }
      return typeof loose.description === 'string' ? loose.description : '—'
    }
  }
}

function operationDescription(operation: Operation): string {
  const loose = operation as unknown as { description?: unknown }
  return typeof loose.description === 'string' ? loose.description : ''
}

function operationProductId(operation: Operation): string | null {
  const loose = operation as unknown as { productId?: unknown }
  return typeof loose.productId === 'string' ? loose.productId : null
}

interface OperationRow {
  key: string
  rawType: string
  storeId: string
  type: string
  store: string
  product: string
  date: string
  createdAtMs: number | null
  quantity: number | string
  stockDelta: string
  stockBalance: string
  moneyImpact: string
  searchBlob: string
}

function PendingQuantityEditor({
  quantity,
  companyBalanceCents,
  unitCostCents,
  onSave,
}: {
  quantity: number
  companyBalanceCents: number
  unitCostCents: number
  onSave: (nextQuantity: number) => void
}) {
  // Remount via key={quantity} clears this draft after a successful save.
  const [typedDraft, setTypedDraft] = useState<number | null>(null)

  const displayValue = typedDraft ?? quantity

  const exceedsCash =
    typedDraft != null &&
    !isPendingQuantityChangeAffordable(companyBalanceCents, quantity, typedDraft, unitCostCents)

  const canIncrease = isPendingQuantityChangeAffordable(
    companyBalanceCents,
    quantity,
    quantity + 1,
    unitCostCents,
  )

  function applyStep(next: number): void {
    if (next < 1 || next === quantity) return
    if (!isPendingQuantityChangeAffordable(companyBalanceCents, quantity, next, unitCostCents)) {
      setTypedDraft(next)
      return
    }
    setTypedDraft(null)
    onSave(next)
  }

  function handleChange(next: number | null): void {
    setTypedDraft(toInputNumberValue(next))
  }

  function handleBlur(): void {
    if (typedDraft == null || typedDraft < 1 || typedDraft === quantity) {
      setTypedDraft(null)
      return
    }
    if (exceedsCash) {
      setTypedDraft(null)
      return
    }
    onSave(typedDraft)
    setTypedDraft(null)
  }

  return (
    <Space size={4}>
      <Button
        size="small"
        htmlType="button"
        aria-label="Уменьшить количество поставки"
        disabled={quantity <= 1}
        onClick={() => applyStep(quantity - 1)}
      >
        −
      </Button>
      <InputNumber
        min={1}
        controls={false}
        size="small"
        status={exceedsCash ? 'error' : undefined}
        value={displayValue}
        onChange={handleChange}
        onBlur={handleBlur}
        aria-label="Количество поставки"
        {...groupedInputNumberProps}
      />
      <Button
        size="small"
        htmlType="button"
        aria-label="Увеличить количество поставки"
        disabled={!canIncrease}
        onClick={() => applyStep(quantity + 1)}
      >
        +
      </Button>
    </Space>
  )
}

export function OperationsScreen({
  state,
  runDomainAction,
  activeStoreId,
  setActiveStoreId,
}: ScreenProps) {
  const defaultProductId = state.catalog[0]?.id ?? ''
  const defaultArriveOnDay = state.day + 1

  const storeId = activeStoreId
  const [productId, setProductId] = useState(defaultProductId)
  const [quantity, setQuantity] = useState<number | null>(40)
  const [arriveOnDay, setArriveOnDay] = useState<number | null>(defaultArriveOnDay)
  const [filter, setFilter] = useState('')
  const [operationTypeFilter, setOperationTypeFilter] = useState<string | null>(null)
  const [operationStoreFilter, setOperationStoreFilter] = useState<string | null>(null)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [stockFilter, setStockFilter] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)

  const resolvedArriveOnDay =
    arriveOnDay != null && arriveOnDay > state.day ? arriveOnDay : state.day + 1

  const resolvedStoreId = state.stores.some((store) => store.id === storeId)
    ? storeId
    : (state.stores[0]?.id ?? '')
  const activeProductId = state.catalog.some((product) => product.id === productId)
    ? productId
    : defaultProductId

  const store = state.stores.find((item) => item.id === resolvedStoreId)
  const product = state.catalog.find((item) => item.id === activeProductId)
  const showStoreSelect = state.stores.length > 1

  const stockRows = useMemo(() => {
    if (!store) return []
    return state.catalog.map((catalogProduct) => {
      const qty = getProductStockQuantity(store, catalogProduct.id)
      return {
        key: catalogProduct.id,
        productId: catalogProduct.id,
        name: catalogProduct.name,
        quantityValue: qty,
        quantity: formatInteger(qty),
        cost: formatMoney(catalogProduct.costCents),
        priceRubles: centsToRubles(catalogProduct.priceCents),
      }
    })
  }, [state.catalog, store])

  const filteredStockRows = useMemo(() => {
    const query = stockFilter.trim().toLowerCase()
    return stockRows.filter((row) => {
      if (query && !row.name.toLowerCase().includes(query)) return false
      if (lowStockOnly && row.quantityValue >= LOW_STOCK_THRESHOLD) return false
      return true
    })
  }, [lowStockOnly, stockFilter, stockRows])

  const hasStockFilters = stockFilter.trim() !== '' || lowStockOnly

  const pendingRows = useMemo(() => {
    return state.pendingOrders.map((order) => {
      const productName =
        state.catalog.find((entry) => entry.id === order.productId)?.name ?? order.productId
      const storeName =
        state.stores.find((entry) => entry.id === order.storeId)?.name ?? order.storeId
      const companyBalanceCents = state.companyCashCents
      return {
        key: order.id,
        orderId: order.id,
        store: storeName,
        product: productName,
        quantity: order.quantity,
        unitCostCents: order.unitCostCents,
        companyBalanceCents,
        cost: formatMoney(order.totalCostCents),
        arriveOnDay: order.arriveOnDay,
        editable: isPendingOrderEditable(state, order),
      }
    })
  }, [state])

  const operationRows = useMemo<OperationRow[]>(() => {
    const storeName = (id: string) => state.stores.find((item) => item.id === id)?.name ?? id
    const productName = (id: string) => state.catalog.find((entry) => entry.id === id)?.name
    const stockKey = (storeId: string, productId: string) => `${storeId}\u0000${productId}`
    const currentStock = (storeId: string, productId: string) => {
      const targetStore = state.stores.find((item) => item.id === storeId)
      return targetStore ? getProductStockQuantity(targetStore, productId) : 0
    }
    // Walk history newest → oldest, undoing each stock change from the current stock.
    const stockAfterByKey = new Map<string, number>()

    return [...state.operations].reverse().map((operation) => {
      const rawType = operation.type as string
      const label = operationTypeLabel(rawType)
      const productId = operationProductId(operation)
      const delta = stockDeltaOf(operation)
      const createdAtMs = Date.parse(operation.createdAt)

      let stockDelta = '—'
      let stockBalance = '—'
      if (productId && delta != null) {
        const key = stockKey(operation.storeId, productId)
        const after = stockAfterByKey.get(key) ?? currentStock(operation.storeId, productId)
        const before = after - delta
        stockAfterByKey.set(key, before)
        stockDelta = formatStockDelta(delta)
        stockBalance =
          operation.type === 'order'
            ? 'ожидает поставки'
            : `${formatInteger(before)} → ${formatInteger(after)}`
      }

      return {
        key: operation.id,
        rawType,
        storeId: operation.storeId,
        type: label,
        store: storeName(operation.storeId),
        product: productId ? (productName(productId) ?? productId) : '—',
        date: formatOperationDateTime(operation.createdAt),
        createdAtMs: Number.isNaN(createdAtMs) ? null : createdAtMs,
        quantity: operationQuantity(operation),
        stockDelta,
        stockBalance,
        moneyImpact: operationMoneyImpact(operation),
        searchBlob: [
          label,
          rawType,
          storeName(operation.storeId),
          productId ? (productName(productId) ?? '') : '',
          operationDescription(operation),
        ]
          .join(' ')
          .toLowerCase(),
      }
    })
  }, [state.catalog, state.operations, state.stores])

  const operationTypeOptions = useMemo(() => {
    const seen = new Set<string>()
    return operationRows.flatMap((row) => {
      if (seen.has(row.rawType)) return []
      seen.add(row.rawType)
      return [{ value: row.rawType, label: row.type }]
    })
  }, [operationRows])

  const operationStoreOptions = useMemo(() => {
    const seen = new Set<string>()
    return operationRows.flatMap((row) => {
      if (seen.has(row.storeId)) return []
      seen.add(row.storeId)
      return [{ value: row.storeId, label: row.store }]
    })
  }, [operationRows])

  const filteredOperations = useMemo(() => {
    const query = filter.trim().toLowerCase()
    const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null
    const toMs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null
    const fromBound = fromMs != null && !Number.isNaN(fromMs) ? fromMs : null
    const toBound = toMs != null && !Number.isNaN(toMs) ? toMs : null

    return operationRows.filter((row) => {
      if (query && !row.searchBlob.includes(query)) return false
      if (operationTypeFilter && row.rawType !== operationTypeFilter) return false
      if (operationStoreFilter && row.storeId !== operationStoreFilter) return false
      if (fromBound != null && (row.createdAtMs == null || row.createdAtMs < fromBound)) {
        return false
      }
      if (toBound != null && (row.createdAtMs == null || row.createdAtMs > toBound)) {
        return false
      }
      return true
    })
  }, [dateFrom, dateTo, filter, operationRows, operationStoreFilter, operationTypeFilter])

  const hasOperationFilters =
    filter !== '' ||
    operationTypeFilter != null ||
    operationStoreFilter != null ||
    dateFrom !== '' ||
    dateTo !== ''

  function resetOperationFilters(): void {
    setFilter('')
    setOperationTypeFilter(null)
    setOperationStoreFilter(null)
    setDateFrom('')
    setDateTo('')
  }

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

  function handleShelfPriceChange(productId: string, priceCents: number): void {
    runDomainAction((current) => updateCatalogProduct(current, productId, { priceCents }))
  }

  if (!store || !product) {
    return <Alert type="error" title="Не удалось загрузить состояние симулятора" showIcon />
  }

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Card title="Заказы (общий счёт компании)" size="small">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Заказ списывает деньги с общего счёта сразу; товар прибывает в выбранный симулированный
          день (по умолчанию — завтра). Повторный заказ того же товара в тот же магазин увеличивает
          уже ожидающую поставку. Продажи выполняются только через симуляцию дней по спросу.
        </Typography.Paragraph>
        <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
          <Space wrap>
            {showStoreSelect ? (
              <Space size={4}>
                <Typography.Text>Магазин</Typography.Text>
                <Select
                  aria-label="Магазин"
                  value={resolvedStoreId}
                  onChange={setActiveStoreId}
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
        </Space>
      </Card>

      <Card title="Ожидают поставки" size="small">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Пока не нажат «следующий день» после оформления, количество меняется сразу (без
          достаточного баланса компании увеличить нельзя — поле подсветится). Отмена поставки
          возвращает деньги на счёт компании.
        </Typography.Paragraph>
        <DataTable
          size="small"
          minScrollWidth={680}
          tableAriaLabel="Ожидающие заказы"
          pagination={false}
          locale={{ emptyText: 'Нет ожидающих заказов' }}
          dataSource={pendingRows}
          columns={[
            { title: 'Магазин', dataIndex: 'store', key: 'store', ellipsis: true, width: 96 },
            { title: 'Товар', dataIndex: 'product', key: 'product', ellipsis: true, width: 104 },
            {
              title: 'Кол-во',
              key: 'quantity',
              width: 148,
              render: (_, row) =>
                row.editable ? (
                  <PendingQuantityEditor
                    key={`${row.orderId}-${row.quantity}`}
                    quantity={row.quantity}
                    companyBalanceCents={row.companyBalanceCents}
                    unitCostCents={row.unitCostCents}
                    onSave={(nextQuantity) => handleSavePendingQuantity(row.orderId, nextQuantity)}
                  />
                ) : (
                  formatInteger(row.quantity)
                ),
            },
            { title: 'Оплачено', dataIndex: 'cost', key: 'cost', width: 88 },
            { title: 'Прибытие', dataIndex: 'arriveOnDay', key: 'arriveOnDay', width: 72 },
            {
              title: 'Действия',
              key: 'actions',
              width: 140,
              render: (_, row) =>
                row.editable ? (
                  <Button size="small" danger onClick={() => handleCancelPending(row.orderId)}>
                    Отменить
                  </Button>
                ) : (
                  <Typography.Text type="secondary">ожидает</Typography.Text>
                ),
            },
          ]}
        />
      </Card>

      <Card title={`Остатки — ${store.name}`} size="small">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Ценник — цена, по которой товар уйдёт при симуляции дней. Чем он выше средней рыночной (в
          разделе «Адаптация»), тем ниже спрос. Низкий остаток — меньше {LOW_STOCK_THRESHOLD} шт.
        </Typography.Paragraph>
        <Space wrap size="middle" style={{ marginBottom: 12 }}>
          <Input.Search
            allowClear
            placeholder="Поиск по товару"
            aria-label="Поиск по остаткам"
            value={stockFilter}
            onChange={(event) => setStockFilter(event.target.value)}
            style={{ width: 220 }}
          />
          <Checkbox
            checked={lowStockOnly}
            onChange={(event) => setLowStockOnly(event.target.checked)}
          >
            {`Низкий остаток (< ${LOW_STOCK_THRESHOLD})`}
          </Checkbox>
        </Space>
        <DataTable
          size="small"
          minScrollWidth={480}
          tableAriaLabel="Остатки"
          pagination={false}
          locale={{ emptyText: hasStockFilters ? 'Ничего не найдено' : 'Остатков пока нет' }}
          dataSource={filteredStockRows}
          columns={[
            { title: 'Товар', dataIndex: 'name', key: 'name', ellipsis: true },
            { title: 'Кол-во', dataIndex: 'quantity', key: 'quantity', width: 72 },
            { title: 'Закупка', dataIndex: 'cost', key: 'cost', width: 88 },
            {
              title: 'Ценник',
              key: 'price',
              width: 120,
              render: (_, row) => (
                <InputNumber
                  aria-label={`Ценник ${row.name}`}
                  min={0.01}
                  step={0.01}
                  precision={2}
                  size="small"
                  value={row.priceRubles}
                  onChange={(next) => {
                    const priceCents = rublesToCents(next)
                    if (priceCents !== undefined) {
                      handleShelfPriceChange(row.productId, priceCents)
                    }
                  }}
                  formatter={formatPriceInput}
                  parser={groupedInputNumberProps.parser}
                />
              ),
            },
          ]}
        />
      </Card>

      <Card
        title="История операций"
        size="small"
        className="operations-history-card"
        extra={
          <Input.Search
            allowClear
            placeholder="Поиск: тип, магазин, товар"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            aria-label="Фильтр операций"
            className="operations-history-card__search"
          />
        }
      >
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Расходы кассы на закупки отражаются в заказах; поставка — только прибытие товара. Аренда и
          продажи появляются при симуляции дней. Остаток восстановлен по истории от текущего остатка
          магазина.
        </Typography.Paragraph>
        <Space wrap size="middle" style={{ marginBottom: 12 }}>
          <Select
            allowClear
            placeholder="Все типы"
            aria-label="Тип операции"
            value={operationTypeFilter ?? undefined}
            onChange={(value?: string) => setOperationTypeFilter(value ?? null)}
            options={operationTypeOptions}
            style={{ minWidth: 160 }}
          />
          <Select
            allowClear
            placeholder="Все магазины"
            aria-label="Магазин операции"
            value={operationStoreFilter ?? undefined}
            onChange={(value?: string) => setOperationStoreFilter(value ?? null)}
            options={operationStoreOptions}
            style={{ minWidth: 170 }}
          />
          <Space size={4} wrap>
            <Typography.Text>Период</Typography.Text>
            <Input
              type="date"
              aria-label="Период с"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => setDateFrom(event.target.value)}
              style={{ width: 150 }}
            />
            <Typography.Text>—</Typography.Text>
            <Input
              type="date"
              aria-label="Период по"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => setDateTo(event.target.value)}
              style={{ width: 150 }}
            />
          </Space>
          <Button onClick={resetOperationFilters} disabled={!hasOperationFilters}>
            Сбросить
          </Button>
        </Space>
        <DataTable
          size="small"
          minScrollWidth={960}
          tableAriaLabel="Операции"
          pagination={{
            defaultPageSize: 10,
            showSizeChanger: true,
            hideOnSinglePage: true,
          }}
          locale={{ emptyText: hasOperationFilters ? 'Ничего не найдено' : 'Операций пока нет' }}
          dataSource={filteredOperations}
          columns={[
            { title: 'Дата', dataIndex: 'date', key: 'date', width: 140, ellipsis: true },
            { title: 'Тип', dataIndex: 'type', key: 'type', width: 130, ellipsis: true },
            { title: 'Магазин', dataIndex: 'store', key: 'store', ellipsis: true, width: 110 },
            { title: 'Товар', dataIndex: 'product', key: 'product', ellipsis: true, width: 110 },
            { title: 'Кол-во', dataIndex: 'quantity', key: 'quantity', width: 72 },
            { title: 'Δ остатка', dataIndex: 'stockDelta', key: 'stockDelta', width: 88 },
            { title: 'Остаток', dataIndex: 'stockBalance', key: 'stockBalance', width: 120 },
            {
              title: 'Деньги',
              dataIndex: 'moneyImpact',
              key: 'moneyImpact',
              ellipsis: true,
              width: 140,
            },
          ]}
        />
      </Card>
    </Space>
  )
}
