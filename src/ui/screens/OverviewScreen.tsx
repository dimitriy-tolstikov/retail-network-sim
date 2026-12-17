import { Alert, Button, Card, InputNumber, Space, Typography } from 'antd'
import { useMemo, useState } from 'react'
import {
  DAILY_RENT_CENTS,
  formatMoney,
  getStageLabel,
  simulateDays,
  type SimulationState,
} from '@/domain'
import { createOperationId, LOW_STOCK_THRESHOLD, MONTH_DAYS } from '@/ui/constants'
import { StageSchemeDiagram } from '@/ui/components/StageSchemeDiagram'
import { groupedInputNumberProps, toInputNumberValue } from '@/ui/numberFormat'
import type { ScreenProps } from './types'

export function OverviewScreen({ state, runDomainAction, onNavigate }: ScreenProps) {
  const [days, setDays] = useState<number | null>(1)

  const stockAlerts = useMemo(() => {
    const alerts: string[] = []
    for (const store of state.stores) {
      for (const item of store.stock) {
        if (item.quantity >= LOW_STOCK_THRESHOLD) continue
        const product = state.catalog.find((entry) => entry.id === item.productId)
        alerts.push(`${store.name}: «${product?.name ?? item.productId}» — ${item.quantity} шт.`)
      }
    }
    return alerts
  }, [state.catalog, state.stores])

  function handleSimulate(dayCount: number): void {
    runDomainAction((current: SimulationState) =>
      simulateDays(current, {
        days: dayCount,
        idFactory: createOperationId,
        nowIso: new Date().toISOString(),
      }),
    )
  }

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Операционный обзор: этап <strong>{getStageLabel(state.stage)}</strong>, день {state.day}.
        Касса первого магазина — {formatMoney(state.stores[0]?.cashCents ?? 0)}, средства владельца
        — {formatMoney(state.ownerCashCents)}. Касс: {state.cashRegisters}. Аренда:{' '}
        {formatMoney(DAILY_RENT_CENTS[state.stage])}/день на точку. Ожидают поставки:{' '}
        {state.pendingOrders.length}.
      </Typography.Paragraph>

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

      <Card title="Схема этапа" size="small">
        <StageSchemeDiagram state={state} />
      </Card>

      <Card title="Симуляция" size="small">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          За день: прибытие заказов → продажи по спросу → аренда → автозаказы на завтра. С
          включённой автоматизацией можно пропустить месяц.
        </Typography.Paragraph>
        <Space wrap>
          <Button type="primary" onClick={() => onNavigate?.('operations')}>
            Заказать товар / вывод
          </Button>
          <InputNumber
            min={1}
            value={days}
            onChange={(value) => setDays(toInputNumberValue(value))}
            aria-label="Число дней симуляции"
            {...groupedInputNumberProps}
          />
          <Button
            onClick={() => {
              if (days != null) handleSimulate(days)
            }}
          >
            Симулировать дни
          </Button>
          <Button onClick={() => handleSimulate(MONTH_DAYS)}>Симулировать месяц</Button>
        </Space>
      </Card>
    </Space>
  )
}
