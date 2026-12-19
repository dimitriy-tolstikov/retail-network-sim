import { Alert, Card, Col, Row, Space, Statistic, Typography } from 'antd'
import { useMemo } from 'react'
import {
  computePeriodTotals,
  formatMoney,
  reconcileCompanyCash,
  reconcileOwnerCash,
} from '@/domain'
import type { ScreenProps } from './types'

export function TotalsScreen({ state }: ScreenProps) {
  const totals = useMemo(() => computePeriodTotals(state), [state])
  const companyReconcile = useMemo(() => reconcileCompanyCash(state), [state])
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
              title="Хранение склада"
              valueRender={() => formatMoney(totals.storageCents)}
            />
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

      <Card title="Сверка счёта компании" size="small">
        <Typography.Paragraph>
          Ожидаемо: {formatMoney(companyReconcile.expectedCashCents)}, факт:{' '}
          {formatMoney(companyReconcile.actualCashCents)}.
        </Typography.Paragraph>
        <Alert
          type={companyReconcile.ok ? 'success' : 'error'}
          showIcon
          title={
            companyReconcile.ok ? 'Сверка счёта компании: ок' : 'Сверка счёта компании: расхождение'
          }
        />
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
