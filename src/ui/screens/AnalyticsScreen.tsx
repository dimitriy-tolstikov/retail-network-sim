import { LockOutlined } from '@ant-design/icons'
import { Alert, Card, Col, Empty, Row, Space, Table, Typography } from 'antd'
import { Line, Column } from '@ant-design/plots'
import { useMemo } from 'react'
import {
  buildProductSalesChartSeries,
  buildRevenueChartSeries,
  formatMoney,
  formatRevenueSummary,
  getCityMap,
  isUnlockGrantedForIntel,
  summarizeRevenueHistory,
} from '@/domain'
import type { ScreenProps } from './types'

function ChartDataTable({
  caption,
  columns,
  rows,
}: {
  caption: string
  columns: string[]
  rows: (string | number)[][]
}) {
  return (
    <details style={{ marginTop: 12 }}>
      <summary style={{ cursor: 'pointer' }}>Таблица данных</summary>
      <table
        style={{
          width: '100%',
          marginTop: 8,
          borderCollapse: 'collapse',
          fontSize: 12,
        }}
      >
        <caption style={{ textAlign: 'left', paddingBottom: 4 }}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                style={{
                  textAlign: 'left',
                  padding: '4px 8px',
                  borderBottom: '1px solid #d9d9d9',
                }}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  style={{ padding: '4px 8px', borderBottom: '1px solid #f0f0f0' }}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

export function AnalyticsScreen({ state }: ScreenProps) {
  const revenueSeries = useMemo(() => buildRevenueChartSeries(state), [state])
  const productSeries = useMemo(() => buildProductSalesChartSeries(state), [state])
  const revenueSummary = useMemo(
    () => summarizeRevenueHistory(state.dailyRevenueHistory ?? []),
    [state],
  )
  const dashboardUnlocked = isUnlockGrantedForIntel(state, 'dashboard')
  const showCompetitorIntel =
    isUnlockGrantedForIntel(state, 'prices') || isUnlockGrantedForIntel(state, 'turnover')

  const cityMap = getCityMap(state)
  const competitorRows = useMemo(
    () =>
      cityMap.competitors.map((rival) => ({
        key: rival.id,
        name: rival.name,
        brand: rival.brand,
        position: `(${rival.position.x}, ${rival.position.y})`,
        turnover: rival.estimatedDailyRevenueCents,
        avgPriceCents: Math.round(
          state.catalog.reduce((s, p) => s + (rival.priceCents[p.id] ?? p.priceCents), 0) /
            Math.max(state.catalog.length, 1),
        ),
      })),
    [cityMap.competitors, state.catalog],
  )

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Аналитика продаж и выручки по дням симуляции. Средняя выручка:{' '}
        <strong>{formatRevenueSummary(state)}</strong>.
      </Typography.Paragraph>

      <Card size="small" title="Выручка по дням">
        {revenueSeries.length > 0 ? (
          <>
            <Line
              data={revenueSeries}
              xField="day"
              yField="revenueRub"
              height={260}
              axis={{ y: { title: '₽' } }}
              tooltip={{
                title: (d: { day: number }) => `День ${d.day}`,
                items: [
                  { field: 'revenueRub', name: 'Выручка', valueFormatter: (v: number) => `${v} ₽` },
                  { field: 'unitsSold', name: 'Продано, шт.' },
                ],
              }}
            />
            <ChartDataTable
              caption="Выручка по дням"
              columns={['День', 'Выручка, ₽', 'Продано, шт.']}
              rows={revenueSeries.map((row) => [row.day, row.revenueRub, row.unitsSold])}
            />
          </>
        ) : (
          <Empty description="Пока нет дневной истории — прогоните несколько дней симуляции." />
        )}
      </Card>

      <Card size="small" title="Продажи по товарам (среднее в день)">
        {productSeries.length > 0 ? (
          <>
            <Column
              data={productSeries}
              xField="productName"
              yField="averageDailyUnits"
              height={280}
              label={{ position: 'top' }}
              axis={{ x: { title: false }, y: { title: 'шт./день' } }}
            />
            <ChartDataTable
              caption="Продажи по товарам"
              columns={['Товар', 'Среднее в день, шт.']}
              rows={productSeries.map((row) => [row.productName, row.averageDailyUnits])}
            />
          </>
        ) : (
          <Empty description="Нет накопленных продаж для графика." />
        )}
      </Card>

      <Card size="small" title="Расширенная аналитика">
        {dashboardUnlocked ? (
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={8}>
              <Typography.Text type="secondary">Суммарная выручка (история)</Typography.Text>
              <div style={{ fontSize: 20, fontWeight: 600 }}>
                {formatMoney(revenueSummary.totalRevenueCents)}
              </div>
            </Col>
            <Col xs={24} sm={8}>
              <Typography.Text type="secondary">Средняя дневная выручка</Typography.Text>
              <div style={{ fontSize: 20, fontWeight: 600 }}>
                {formatMoney(revenueSummary.averageDailyRevenueCents)}
              </div>
            </Col>
            <Col xs={24} sm={8}>
              <Typography.Text type="secondary">Дней в выборке</Typography.Text>
              <div style={{ fontSize: 20, fontWeight: 600 }}>
                {state.dailyRevenueHistory?.length ?? 0}
              </div>
            </Col>
          </Row>
        ) : (
          <Alert
            type="warning"
            showIcon
            icon={<LockOutlined />}
            title="BI-дашборд не разблокирован"
            description="Купите модуль «BI-дашборд: графики и KPI» или «Аналитика спроса» на экране автоматики, чтобы открыть KPI-блок."
          />
        )}
      </Card>

      <Card size="small" title="Конкуренты на рынке">
        {showCompetitorIntel ? (
          <Table
            size="small"
            pagination={false}
            dataSource={competitorRows}
            scroll={{ x: true }}
            columns={[
              { title: 'Магазин', dataIndex: 'name', key: 'name' },
              { title: 'Бренд', dataIndex: 'brand', key: 'brand' },
              { title: 'Клетка', dataIndex: 'position', key: 'position' },
              ...(isUnlockGrantedForIntel(state, 'turnover')
                ? [
                    {
                      title: 'Оборот/день',
                      key: 'turnover',
                      render: (_: unknown, row: (typeof competitorRows)[number]) =>
                        formatMoney(row.turnover),
                    },
                  ]
                : []),
              ...(isUnlockGrantedForIntel(state, 'prices')
                ? [
                    {
                      title: 'Ср. цена',
                      key: 'avgPrice',
                      render: (_: unknown, row: (typeof competitorRows)[number]) =>
                        formatMoney(row.avgPriceCents),
                    },
                  ]
                : []),
            ]}
          />
        ) : (
          <Alert
            type="info"
            showIcon
            icon={<LockOutlined />}
            title="Разведка конкурентов закрыта"
            description="Разблокируйте «Мониторинг цен» или «Оборот конкурентов» в автоматике."
          />
        )}
      </Card>
    </Space>
  )
}
