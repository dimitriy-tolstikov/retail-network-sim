import { Button, Card, Col, InputNumber, Row, Select, Space, Switch, Table, Typography } from 'antd'
import { useMemo, useState } from 'react'
import {
  getStoreStockQuantity,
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

  const productName = state.catalog.find((product) => product.id === productId)?.name ?? 'не выбран'

  const stockByStore = useMemo(() => {
    if (!productId) return []
    return state.stores.map((store) => ({
      storeId: store.id,
      name: store.name,
      quantity: getStoreStockQuantity(store, productId),
    }))
  }, [productId, state.stores])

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

  const threshold = minStock ?? '—'
  const orderAmount = orderQty ?? '—'

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Автозаказ срабатывает при симуляции дней и вручную по кнопке «Проверить сейчас». Записи
        появляются в истории операций как «Автоматизация» и в таблице ниже.
      </Typography.Paragraph>

      <Card title="Правило автозаказа" size="small">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Одно правило на выбранный товар. Для <strong>каждого магазина</strong> сети: если остаток
          этого товара <strong>меньше порога</strong>, оформляется заказ на указанное количество
          (оплата сразу, прибытие на следующий день симуляции).
        </Typography.Paragraph>

        <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
          <div>
            <Typography.Text strong>Какой товар контролировать</Typography.Text>
            <Select
              aria-label="Товар для автозаказа"
              value={productId || undefined}
              onChange={setProductId}
              style={{ width: '100%', maxWidth: 320, marginTop: 8 }}
              options={state.catalog.map((product) => ({
                value: product.id,
                label: product.name,
              }))}
            />
          </div>

          <Row gutter={[24, 16]}>
            <Col xs={24} sm={12} md={10}>
              <Typography.Text strong>Порог остатка, шт.</Typography.Text>
              <Typography.Paragraph type="secondary" style={{ marginBottom: 8, fontSize: 13 }}>
                Заказ оформляется, когда остаток <strong>строго меньше</strong> этого числа.
              </Typography.Paragraph>
              <InputNumber
                min={0}
                value={minStock}
                onChange={(value) => setMinStock(toInputNumberValue(value))}
                aria-label="Порог остатка, шт."
                addonAfter="шт."
                style={{ width: '100%', maxWidth: 200 }}
                {...groupedInputNumberProps}
              />
            </Col>
            <Col xs={24} sm={12} md={10}>
              <Typography.Text strong>Размер заказа, шт.</Typography.Text>
              <Typography.Paragraph type="secondary" style={{ marginBottom: 8, fontSize: 13 }}>
                Сколько единиц заказать в магазине, где сработало условие (к ожидающей поставке
                добавится это количество).
              </Typography.Paragraph>
              <InputNumber
                min={1}
                value={orderQty}
                onChange={(value) => setOrderQty(toInputNumberValue(value))}
                aria-label="Размер заказа, шт."
                addonAfter="шт."
                style={{ width: '100%', maxWidth: 200 }}
                {...groupedInputNumberProps}
              />
            </Col>
          </Row>

          {stockByStore.length > 0 ? (
            <Typography.Paragraph style={{ marginBottom: 0 }}>
              <Typography.Text type="secondary">
                Сейчас на складах «{productName}»:{' '}
              </Typography.Text>
              {stockByStore.map((item, index) => (
                <span key={item.storeId}>
                  {index > 0 ? '; ' : null}
                  {item.name} — {item.quantity} шт.
                  {item.quantity < (minStock ?? 0) ? (
                    <Typography.Text type="warning"> (ниже порога)</Typography.Text>
                  ) : null}
                </span>
              ))}
            </Typography.Paragraph>
          ) : null}

          <Card size="small" type="inner" title="Как сработает правило">
            <Typography.Paragraph style={{ marginBottom: 0 }}>
              Товар «<strong>{productName}</strong>» · в каждом магазине: если остаток{' '}
              <strong>&lt; {threshold} шт.</strong> → заказать <strong>{orderAmount} шт.</strong>{' '}
              (деньги спишутся сразу, товар приедет завтра по календарю симуляции).
            </Typography.Paragraph>
          </Card>

          <Space wrap align="center" size="middle">
            <Space>
              <Switch checked={enabled} onChange={setEnabled} aria-label="Правило включено" />
              <span>
                <Typography.Text>Включено</Typography.Text>
                <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                  Учитывается при «Следующий день» и «Симулировать месяц»
                </Typography.Text>
              </span>
            </Space>
            <Button onClick={handleSaveRule}>Сохранить правило</Button>
            <Space orientation="vertical" size={0}>
              <Button type="primary" onClick={handleRunOnce}>
                Проверить сейчас
              </Button>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Один раз применить правило без ожидания нового дня
              </Typography.Text>
            </Space>
          </Space>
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
