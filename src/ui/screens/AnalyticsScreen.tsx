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
        ) : (
          <Empty description="Пока нет дневной истории — прогоните несколько дней симуляции." />
        )}
      </Card>

      <Card size="small" title="Продажи по товарам (среднее в день)">
        {productSeries.length > 0 ? (
          <Column
            data={productSeries}
            xField="productName"
            yField="averageDailyUnits"
            height={280}
            label={{ position: 'top' }}
            axis={{ x: { title: false }, y: { title: 'шт./день' } }}
          />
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
