import {
  Button,
  Card,
  Col,
  InputNumber,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd'
import { useMemo, useState } from 'react'
import {
  getStoreStockQuantity,
  removeAutomationRule,
  runAutomation,
  setAutomationRule,
  type AutomationRule,
  type SimulationState,
} from '@/domain'
import { createAutomationRuleId, createOperationId, OPERATION_LABELS } from '@/ui/constants'
import { formatOperationDateTime } from '@/ui/formatDateTime'
import { groupedInputNumberProps, toInputNumberValue } from '@/ui/numberFormat'
import type { ScreenProps } from './types'

const DEFAULT_RULE_ID = 'rule-auto-order-1'

function pickInitialRuleId(rules: AutomationRule[]): string {
  const preferred = rules.find((rule) => rule.id === DEFAULT_RULE_ID)
  return preferred?.id ?? rules[0]?.id ?? DEFAULT_RULE_ID
}

function blankRuleForm(): Pick<AutomationRule, 'productId' | 'minStock' | 'orderQty' | 'enabled'> {
  return { productId: '', minStock: 5, orderQty: 10, enabled: false }
}

export function AutomationScreen({ state, runDomainAction }: ScreenProps) {
  const [editingRuleId, setEditingRuleId] = useState(() => pickInitialRuleId(state.automationRules))

  const editingRule = state.automationRules.find((rule) => rule.id === editingRuleId)

  const [productId, setProductId] = useState(editingRule?.productId ?? state.catalog[0]?.id ?? '')
  const [minStock, setMinStock] = useState<number | null>(editingRule?.minStock ?? 5)
  const [orderQty, setOrderQty] = useState<number | null>(editingRule?.orderQty ?? 10)
  const [enabled, setEnabled] = useState(editingRule?.enabled ?? false)

  const isPersisted = state.automationRules.some((rule) => rule.id === editingRuleId)

  const productName = state.catalog.find((product) => product.id === productId)?.name ?? 'не выбран'

  const ruleListRows = useMemo(() => {
    return state.automationRules.map((rule) => ({
      key: rule.id,
      ruleId: rule.id,
      product:
        state.catalog.find((product) => product.id === rule.productId)?.name ?? rule.productId,
      minStock: rule.minStock,
      orderQty: rule.orderQty,
      enabled: rule.enabled,
    }))
  }, [state.automationRules, state.catalog])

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

  function loadRuleIntoForm(rule: AutomationRule): void {
    setEditingRuleId(rule.id)
    setProductId(rule.productId)
    setMinStock(rule.minStock)
    setOrderQty(rule.orderQty)
    setEnabled(rule.enabled)
  }

  function loadDraftRule(ruleId: string): void {
    const defaults = blankRuleForm()
    setEditingRuleId(ruleId)
    setProductId(defaults.productId || state.catalog[0]?.id || '')
    setMinStock(defaults.minStock)
    setOrderQty(defaults.orderQty)
    setEnabled(defaults.enabled)
  }

  function handleSaveRule(): void {
    if (!productId || minStock == null || orderQty == null) return

    const rule: AutomationRule = {
      id: editingRuleId,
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
        id: editingRuleId,
        productId,
        minStock,
        orderQty,
        enabled: true,
      })
      return runAutomation(withRule, {
        at: new Date().toISOString(),
        idFactory: createOperationId,
        onlyRuleIds: [editingRuleId],
      })
    })
    setEnabled(true)
  }

  function handleAddRule(): void {
    loadDraftRule(createAutomationRuleId())
  }

  function handleDeleteRule(ruleId: string): void {
    const remaining = state.automationRules.filter((rule) => rule.id !== ruleId)
    runDomainAction((current: SimulationState) => removeAutomationRule(current, ruleId))

    if (ruleId !== editingRuleId) return

    if (remaining[0]) {
      loadRuleIntoForm(remaining[0])
      return
    }
    loadDraftRule(createAutomationRuleId())
  }

  const threshold = minStock ?? '—'
  const orderAmount = orderQty ?? '—'

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Правила хранятся в состоянии симулятора (и в JSON при экспорте). Ниже — полный список; форма
        редактирует одно выбранное правило. Журнал срабатываний — в конце страницы и в истории
        операций.
      </Typography.Paragraph>

      <Card
        title="Все правила автозаказа"
        size="small"
        extra={
          <Button type="primary" onClick={handleAddRule}>
            Добавить правило
          </Button>
        }
      >
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          При симуляции дней выполняются все правила со статусом «Включено». На каждый товар в
          правиле проверяется остаток в каждом магазине.
        </Typography.Paragraph>
        <Table
          size="small"
          pagination={false}
          locale={{ emptyText: 'Правил пока нет — добавьте первое' }}
          dataSource={ruleListRows}
          onRow={(row) =>
            row.ruleId === editingRuleId
              ? { style: { background: 'var(--ant-color-primary-bg)' } }
              : {}
          }
          columns={[
            { title: 'Товар', dataIndex: 'product', key: 'product' },
            { title: 'Порог, шт.', dataIndex: 'minStock', key: 'minStock' },
            { title: 'Заказ, шт.', dataIndex: 'orderQty', key: 'orderQty' },
            {
              title: 'Статус',
              key: 'enabled',
              render: (_, row) =>
                row.enabled ? <Tag color="success">Включено</Tag> : <Tag>Выключено</Tag>,
            },
            {
              title: '',
              key: 'actions',
              render: (_, row) => (
                <Space size="small">
                  <Button
                    size="small"
                    type={row.ruleId === editingRuleId ? 'primary' : 'default'}
                    onClick={() => {
                      const rule = state.automationRules.find((item) => item.id === row.ruleId)
                      if (rule) loadRuleIntoForm(rule)
                    }}
                  >
                    {row.ruleId === editingRuleId ? 'Редактируется' : 'Изменить'}
                  </Button>
                  <Button size="small" danger onClick={() => handleDeleteRule(row.ruleId)}>
                    Удалить
                  </Button>
                </Space>
              ),
            },
          ]}
          components={{
            table: (props) => <table {...props} aria-label="Список правил автозаказа" />,
          }}
        />
      </Card>

      <Card
        title={
          isPersisted ? 'Редактирование выбранного правила' : 'Новое правило (ещё не сохранено)'
        }
        size="small"
      >
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Для <strong>каждого магазина</strong> сети: если остаток товара{' '}
          <strong>меньше порога</strong>, оформляется заказ на указанное количество (оплата сразу,
          прибытие на следующий день симуляции).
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

          <Card size="small" type="inner" title="Как сработает это правило">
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
            <Button type="primary" onClick={handleSaveRule}>
              {isPersisted ? 'Сохранить изменения' : 'Сохранить новое правило'}
            </Button>
            <Space orientation="vertical" size={0}>
              <Button onClick={handleRunOnce}>Проверить сейчас</Button>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Один раз применить только это правило
              </Typography.Text>
            </Space>
          </Space>
        </Space>
      </Card>

      <Card title="Срабатывания автоматизации" size="small">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Это журнал фактов: когда правило уже сработало в симуляции, а не список настроек.
        </Typography.Paragraph>
        <Table
          size="small"
          pagination={{ pageSize: 8, hideOnSinglePage: true }}
          locale={{ emptyText: 'Автоматизация ещё не срабатывала' }}
          dataSource={automationRows}
          columns={[
            { title: 'Тип', dataIndex: 'type', key: 'type' },
            { title: 'Магазин', dataIndex: 'store', key: 'store' },
            { title: 'Описание', dataIndex: 'description', key: 'description' },
            {
              title: 'Время',
              key: 'createdAt',
              render: (_, row) => (
                <time dateTime={row.createdAt}>{formatOperationDateTime(row.createdAt)}</time>
              ),
            },
          ]}
          components={{
            table: (props) => <table {...props} aria-label="Журнал срабатываний автоматизации" />,
          }}
        />
      </Card>
    </Space>
  )
}
