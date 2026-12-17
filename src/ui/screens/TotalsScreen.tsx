import { Alert, Card, Col, Row, Space, Statistic, Typography } from 'antd'
import { useMemo } from 'react'
import { computePeriodTotals, formatMoney, reconcileOwnerCash, reconcileStoreCash } from '@/domain'
import type { ScreenProps } from './types'

export function TotalsScreen({ state }: ScreenProps) {
  const store = state.stores[0]
  const totals = useMemo(() => computePeriodTotals(state), [state])
  const storeReconcile = useMemo(
    () => (store ? reconcileStoreCash(state, store.id) : null),
    [state, store],
  )
  const ownerReconcile = useMemo(() => reconcileOwnerCash(state), [state])

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Итоги за весь период. Закупки учитываются в момент заказа (деньги уходят сразу). Поставка —
        только прибытие товара. Аренда и продажи появляются при симуляции дней.
      </Typography.Paragraph>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8} md={6}>
          <Card size="small">
            <Statistic title="Выручка" valueRender={() => formatMoney(totals.revenueCents)} />
          </Card>
        </Col>
        <Col xs={24} sm={8} md={6}>
          <Card size="small">
            <Statistic
              title="Затраты на заказы"
              valueRender={() => formatMoney(totals.supplyCostCents)}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8} md={6}>
          <Card size="small">
            <Statistic title="Аренда" valueRender={() => formatMoney(totals.rentCents)} />
          </Card>
        </Col>
        <Col xs={24} sm={8} md={6}>
          <Card size="small">
            <Statistic
              title="Выведено владельцу"
              valueRender={() => formatMoney(totals.withdrawnCents)}
            />
          </Card>
        </Col>
      </Row>

      <Card title="Сверка кассы магазина" size="small">
        {storeReconcile ? (
          <>
            <Typography.Paragraph>
              Ожидаемо: {formatMoney(storeReconcile.expectedCashCents)}, факт:{' '}
              {formatMoney(storeReconcile.actualCashCents)}.
            </Typography.Paragraph>
            <Alert
              type={storeReconcile.ok ? 'success' : 'error'}
              showIcon
              title={
                storeReconcile.ok
                  ? 'Сверка кассы магазина: ок'
                  : 'Сверка кассы магазина: расхождение'
              }
            />
          </>
        ) : (
          <Alert type="warning" showIcon title="Магазин не найден" />
        )}
      </Card>

      <Card title="Сверка средств владельца" size="small">
        <Typography.Paragraph>
          Ожидаемо: {formatMoney(ownerReconcile.expectedCashCents)}, факт:{' '}
          {formatMoney(ownerReconcile.actualCashCents)}.
        </Typography.Paragraph>
        <Alert
          type={ownerReconcile.ok ? 'success' : 'error'}
          showIcon
          title={
            ownerReconcile.ok
              ? 'Сверка средств владельца: ок'
              : 'Сверка средств владельца: расхождение'
          }
        />
      </Card>
    </Space>
  )
}
