import { Button, Card, InputNumber, Select, Space, Switch, Table, Typography } from 'antd'
import { useMemo, useState } from 'react'
import {
  runAutomation,
  setAutomationRule,
  type AutomationRule,
  type SimulationState,
} from '@/domain'
import { createOperationId, OPERATION_LABELS } from '@/ui/constants'
import { groupedInputNumberProps, toInputNumberValue } from '@/ui/numberFormat'
import type { ScreenProps } from './types'

const DEFAULT_RULE_ID = 'rule-auto-order-1'

export function AutomationScreen({ state, runDomainAction }: ScreenProps) {
  const existing =
    state.automationRules.find((rule) => rule.id === DEFAULT_RULE_ID) ?? state.automationRules[0]

  const [productId, setProductId] = useState(existing?.productId ?? state.catalog[0]?.id ?? '')
  const [minStock, setMinStock] = useState<number | null>(existing?.minStock ?? 5)
  const [orderQty, setOrderQty] = useState<number | null>(existing?.orderQty ?? 10)
  const [enabled, setEnabled] = useState(existing?.enabled ?? false)

  const automationRows = useMemo(() => {
    return [...state.operations]
      .reverse()
      .filter((operation) => operation.type === 'automation')
      .map((operation) => ({
        key: operation.id,
        type: OPERATION_LABELS.automation,
        store:
          state.stores.find((store) => store.id === operation.storeId)?.name ?? operation.storeId,
        description: operation.description,
        createdAt: operation.createdAt,
      }))
  }, [state.operations, state.stores])

  function handleSaveRule(): void {
    if (!productId || minStock == null || orderQty == null) return

    const rule: AutomationRule = {
      id: existing?.id ?? DEFAULT_RULE_ID,
      productId,
      minStock,
      orderQty,
      enabled,
    }

    runDomainAction((current: SimulationState) => setAutomationRule(current, rule))
  }

  function handleRunOnce(): void {
    if (!productId || minStock == null || orderQty == null) return
    runDomainAction((current: SimulationState) => {
      const withRule = setAutomationRule(current, {
        id: existing?.id ?? DEFAULT_RULE_ID,
        productId,
        minStock,
        orderQty,
        enabled: true,
      })
      return runAutomation(withRule, {
        at: new Date().toISOString(),
        idFactory: createOperationId,
      })
    })
    setEnabled(true)
  }

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Правило автозаказа: если остаток ниже порога, система оформляет заказ (деньги сразу, товар
        завтра). С включённой автоматизацией можно симулировать месяц на обзоре — бизнес сам
        закупает. Срабатывания видны в истории как «Автоматизация».
      </Typography.Paragraph>

      <Card title="Правило по умолчанию" size="small">
        <Space wrap>
          <Space size={4}>
            <Typography.Text>Товар</Typography.Text>
            <Select
              aria-label="Товар автозаказа"
              value={productId}
              onChange={setProductId}
              style={{ minWidth: 160 }}
              options={state.catalog.map((product) => ({
                value: product.id,
                label: product.name,
              }))}
            />
          </Space>
          <InputNumber
            min={0}
            value={minStock}
            onChange={(value) => setMinStock(toInputNumberValue(value))}
            aria-label="Минимальный остаток"
            placeholder="мин. остаток"
            {...groupedInputNumberProps}
          />
          <InputNumber
            min={1}
            value={orderQty}
            onChange={(value) => setOrderQty(toInputNumberValue(value))}
            aria-label="Объём заказа"
            placeholder="объём заказа"
            {...groupedInputNumberProps}
          />
          <Space>
            <Switch checked={enabled} onChange={setEnabled} aria-label="Правило включено" />
            <span>Включено</span>
          </Space>
          <Button onClick={handleSaveRule}>Сохранить правило</Button>
          <Button type="primary" onClick={handleRunOnce}>
            Запустить автоматизацию
          </Button>
        </Space>
      </Card>

      <Card title="Срабатывания автоматизации" size="small">
        <Table
          size="small"
          pagination={{ pageSize: 8, hideOnSinglePage: true }}
          locale={{ emptyText: 'Автоматизация ещё не срабатывала' }}
          dataSource={automationRows}
          columns={[
            { title: 'Тип', dataIndex: 'type', key: 'type' },
            { title: 'Магазин', dataIndex: 'store', key: 'store' },
            { title: 'Описание', dataIndex: 'description', key: 'description' },
            { title: 'Время', dataIndex: 'createdAt', key: 'createdAt' },
          ]}
          components={{
            table: (props) => <table {...props} aria-label="Автоматизация" />,
          }}
        />
      </Card>
    </Space>
  )
}
