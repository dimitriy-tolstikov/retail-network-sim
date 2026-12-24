import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Flex,
  Row,
  Select,
  Space,
  Statistic,
  Typography,
} from 'antd'
import type { Dayjs } from 'dayjs'
import { useMemo, useState } from 'react'
import {
  MAX_OPERATIONS,
  computePeriodTotals,
  computeProductPeriodTotals,
  formatMoney,
  reconcileCompanyCash,
  reconcileOwnerCash,
  type CashReconciliation,
  type ProductPeriodTotals,
} from '@/domain'
import { DataTable, type DataTableProps } from '@/ui/components/DataTable'
import type { ScreenProps } from './types'

/** Signed percent change for equal-length period comparison. */
function percentChangeLabel(currentCents: number, previousCents: number): string {
  if (previousCents === 0) {
    return currentCents === 0 ? '0%' : 'нет базы для сравнения'
  }
  const percent = Math.round(((currentCents - previousCents) / previousCents) * 100)
  return `${percent > 0 ? '+' : ''}${percent}%`
}

function ReconciliationCard({ title, result }: { title: string; result: CashReconciliation }) {
  return (
    <Card size="small" title={title}>
      <Space orientation="vertical" size={4} style={{ width: '100%' }}>
        {result.verifiable ? (
          <>
            <Typography.Text>
              Опорный остаток: {formatMoney(result.openingCashCents)}
            </Typography.Text>
            {result.archivedEffectsCents !== 0 && (
              <Typography.Text>
                Свёрнутая история: {formatMoney(result.archivedEffectsCents)}
              </Typography.Text>
            )}
            {result.manualAdjustmentsCents !== 0 && (
              <Typography.Text type="warning">
                Ручная корректировка: {formatMoney(result.manualAdjustmentsCents)}
              </Typography.Text>
            )}
            <Typography.Text>Ожидаемо: {formatMoney(result.expectedCashCents)}</Typography.Text>
            <Typography.Text>Факт: {formatMoney(result.actualCashCents)}</Typography.Text>
            {!result.ok && (
              <Typography.Text type="danger">
                Расхождение: {formatMoney(result.differenceCents)}
              </Typography.Text>
            )}
            <Alert
              type={result.ok ? 'success' : 'error'}
              showIcon
              title={result.ok ? 'Сверка: ок' : 'Сверка: расхождение'}
            />
          </>
        ) : (
          <>
            <Typography.Text>Факт: {formatMoney(result.actualCashCents)}</Typography.Text>
            <Alert
              type="warning"
              showIcon
              title="Сверка: нельзя проверить"
              description="Нет опорного остатка кассы: состояние загружено из старого сейва без журнала кассы. Сверка станет доступна после сброса или новой симуляции."
            />
          </>
        )}
      </Space>
    </Card>
  )
}

export function TotalsScreen({ state }: ScreenProps) {
  const [period, setPeriod] = useState<[Dayjs, Dayjs] | null>(null)
  const [storeId, setStoreId] = useState<string | undefined>(undefined)

  const fromIso = period?.[0].startOf('day').toISOString()
  const toIso = period?.[1].endOf('day').toISOString()

  const totals = useMemo(
    () => computePeriodTotals(state, fromIso, toIso, storeId),
    [state, fromIso, toIso, storeId],
  )
  const productTotals = useMemo(
    () => computeProductPeriodTotals(state, fromIso, toIso, storeId),
    [state, fromIso, toIso, storeId],
  )
  const companyReconcile = useMemo(() => reconcileCompanyCash(state), [state])
  const ownerReconcile = useMemo(() => reconcileOwnerCash(state), [state])

  const comparison = useMemo(() => {
    if (!period) return null
    const days = period[1].startOf('day').diff(period[0].startOf('day'), 'day') + 1
    const previousFromIso = period[0].subtract(days, 'day').startOf('day').toISOString()
    const previousToIso = period[0].subtract(1, 'millisecond').toISOString()
    const previousRevenueCents = computePeriodTotals(
      state,
      previousFromIso,
      previousToIso,
      storeId,
    ).revenueCents
    return { previousRevenueCents, currentRevenueCents: totals.revenueCents }
  }, [state, period, storeId, totals.revenueCents])

  const productNameById = useMemo(
    () => new Map(state.catalog.map((product) => [product.id, product.name] as const)),
    [state.catalog],
  )

  const productColumns: NonNullable<DataTableProps<ProductPeriodTotals>['columns']> = [
    {
      title: 'Товар',
      dataIndex: 'productId',
      key: 'productId',
      render: (productId: string) => productNameById.get(productId) ?? productId,
    },
    {
      title: 'Продано, шт.',
      dataIndex: 'unitsSold',
      key: 'unitsSold',
      align: 'right',
      width: 110,
    },
    {
      title: 'Выручка до налога',
      dataIndex: 'grossRevenueCents',
      key: 'grossRevenueCents',
      align: 'right',
      width: 150,
      render: (value: number) => formatMoney(value),
    },
    {
      title: 'Выручка после налога',
      dataIndex: 'netRevenueCents',
      key: 'netRevenueCents',
      align: 'right',
      width: 160,
      render: (value: number) => formatMoney(value),
    },
    {
      title: 'Налог',
      dataIndex: 'taxCents',
      key: 'taxCents',
      align: 'right',
      width: 120,
      render: (value: number) => formatMoney(value),
    },
    {
      title: 'Закупка',
      dataIndex: 'orderCostCents',
      key: 'orderCostCents',
      align: 'right',
      width: 130,
      render: (value: number) => formatMoney(value),
    },
    {
      title: 'Пошлина',
      dataIndex: 'dutyCents',
      key: 'dutyCents',
      align: 'right',
      width: 120,
      render: (value: number) => formatMoney(value),
    },
  ]

  const filtered = period !== null || storeId !== undefined
  // Owner withdrawals are deliberately excluded: they move profit to the owner,
  // they are not a business expense. Duty is already inside supplyCostCents.
  const periodResultCents =
    totals.revenueCents -
    (totals.supplyCostCents +
      totals.rentCents +
      totals.storageCents +
      totals.upgradeCents +
      totals.registerCents)
  const developmentCents = totals.upgradeCents + totals.registerCents
  const cards = [
    { title: 'Выручка (после налога)', value: totals.revenueCents },
    { title: 'Результат периода', value: periodResultCents },
    { title: 'Выручка до налога', value: totals.grossRevenueCents },
    { title: 'Налог', value: totals.taxCents },
    { title: 'Затраты на заказы', value: totals.supplyCostCents },
    { title: 'Пошлина (в заказах)', value: totals.dutyCents },
    { title: 'Аренда', value: totals.rentCents },
    { title: 'Хранение склада', value: totals.storageCents },
    { title: 'Развитие и оборудование', value: developmentCents },
    { title: 'Выведено владельцу', value: totals.withdrawnCents },
  ]

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        {filtered ? 'Итоги за выбранный период и точку.' : 'Итоги за весь период.'} Закупки
        учитываются в момент заказа (деньги уходят сразу). Поставка — только прибытие товара. Аренда
        и продажи появляются при симуляции дней. История хранит последние {MAX_OPERATIONS} операций:
        более старые свёрнуты в опорный остаток и не попадают в фильтр периода.
      </Typography.Paragraph>

      <Card size="small">
        <Flex gap={12} wrap="wrap" align="center">
          <DatePicker.RangePicker
            value={period}
            onChange={(dates) => {
              const start = dates?.[0]
              const end = dates?.[1]
              setPeriod(start && end ? [start, end] : null)
            }}
            allowClear
            placeholder={['Начало периода', 'Конец периода']}
            style={{ flex: '1 1 260px', minWidth: 220 }}
          />
          <Select
            allowClear
            placeholder="Все точки"
            value={storeId}
            onChange={(value) => setStoreId(value)}
            options={state.stores.map((store) => ({ value: store.id, label: store.name }))}
            style={{ flex: '1 1 200px', minWidth: 180 }}
          />
          <Button
            onClick={() => {
              setPeriod(null)
              setStoreId(undefined)
            }}
            disabled={!filtered}
          >
            Сбросить
          </Button>
        </Flex>
      </Card>

      <Row gutter={[16, 16]}>
        {cards.map((card) => (
          <Col key={card.title} xs={12} sm={8} md={6}>
            <Card size="small" style={{ height: '100%' }}>
              <Statistic title={card.title} valueRender={() => formatMoney(card.value)} />
            </Card>
          </Col>
        ))}
      </Row>

      <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
        Результат периода = выручка после налога − (закупки с пошлиной + аренда + хранение склада +
        развитие и оборудование). «Развитие и оборудование» = улучшения + дополнительные кассы.
        Выведенные владельцу деньги не вычитаются: это перевод владельцу, а не расход бизнеса.
        Пошлина уже входит в закупки, поэтому отдельно не вычитается.
      </Typography.Paragraph>

      {comparison && (
        <Typography.Text type="secondary">
          Выручка после налога к прошлому периоду:{' '}
          {percentChangeLabel(comparison.currentRevenueCents, comparison.previousRevenueCents)}
        </Typography.Text>
      )}

      <Card size="small" title="По товарам за период">
        <DataTable<ProductPeriodTotals>
          tableAriaLabel="По товарам за период"
          minScrollWidth={760}
          dataSource={productTotals}
          columns={productColumns}
          rowKey="productId"
          pagination={false}
          size="small"
          locale={{ emptyText: 'Нет операций по товарам за период' }}
        />
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <ReconciliationCard title="Сверка счёта компании" result={companyReconcile} />
        </Col>
        <Col xs={24} lg={12}>
          <ReconciliationCard title="Сверка средств владельца" result={ownerReconcile} />
        </Col>
      </Row>
    </Space>
  )
}
