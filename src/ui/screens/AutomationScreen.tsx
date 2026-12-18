import {
  Button,
  Card,
  Tabs,
  Col,
  InputNumber,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import { useMemo, useState } from 'react'
import {
  formatInteger,
  getMaxAutomationRuleSlots,
  getStoreStockQuantity,
  hasAutomationUnlock,
  previewAutomation,
  removeAutomationRule,
  runAutomation,
  setAutomationRule,
  type AutomationOrderMode,
  type AutomationRule,
  type AutomationRuleScope,
  type SimulationState,
} from '@/domain'
import { AutomationUpgradeTree } from '@/ui/components/AutomationUpgradeTree'
import { createAutomationRuleId, createOperationId, OPERATION_LABELS } from '@/ui/constants'
import { formatOperationDateTime } from '@/ui/formatDateTime'
import { groupedInputNumberProps, toInputNumberValue } from '@/ui/numberFormat'
import type { ScreenProps } from './types'

const DEFAULT_RULE_ID = 'rule-auto-order-1'

function pickInitialRuleId(rules: AutomationRule[]): string {
  const preferred = rules.find((rule) => rule.id === DEFAULT_RULE_ID)
  return preferred?.id ?? rules[0]?.id ?? DEFAULT_RULE_ID
}

function blankRuleForm(): Pick<
  AutomationRule,
  | 'productId'
  | 'minStock'
  | 'orderQty'
  | 'enabled'
  | 'scope'
  | 'orderMode'
  | 'considerPending'
  | 'targetStock'
  | 'coverDays'
  | 'demandFactor'
> {
  return {
    productId: '',
    minStock: 5,
    orderQty: 10,
    enabled: false,
    scope: 'single',
    orderMode: 'fixed',
    considerPending: false,
  }
}

export function AutomationScreen({ state, runDomainAction }: ScreenProps) {
  const hasCore = hasAutomationUnlock(state, 'auto-core')
  const maxRuleSlots = getMaxAutomationRuleSlots(state)
  const atSlotLimit = state.automationRules.length >= maxRuleSlots

  const [editingRuleId, setEditingRuleId] = useState(() => pickInitialRuleId(state.automationRules))

  const editingRule = state.automationRules.find((rule) => rule.id === editingRuleId)

  const defaults = blankRuleForm()
  const [productId, setProductId] = useState(editingRule?.productId ?? state.catalog[0]?.id ?? '')
  const [minStock, setMinStock] = useState<number | null>(
    editingRule?.minStock ?? defaults.minStock,
  )
  const [orderQty, setOrderQty] = useState<number | null>(
    editingRule?.orderQty ?? defaults.orderQty,
  )
  const [enabled, setEnabled] = useState(editingRule?.enabled ?? defaults.enabled)
  const [scope, setScope] = useState<AutomationRuleScope>(editingRule?.scope ?? defaults.scope!)
  const [orderMode, setOrderMode] = useState<AutomationOrderMode>(
    editingRule?.orderMode ?? defaults.orderMode!,
  )
  const [considerPending, setConsiderPending] = useState(
    editingRule?.considerPending ?? defaults.considerPending ?? false,
  )
  const [targetStock, setTargetStock] = useState<number | null>(editingRule?.targetStock ?? null)
  const [coverDays, setCoverDays] = useState<number | null>(editingRule?.coverDays ?? null)
  const [demandFactor, setDemandFactor] = useState<number | null>(editingRule?.demandFactor ?? null)
  const [previewLines, setPreviewLines] = useState<ReturnType<typeof previewAutomation> | null>(
    null,
  )

  const isPersisted = state.automationRules.some((rule) => rule.id === editingRuleId)

  const productName = state.catalog.find((product) => product.id === productId)?.name ?? 'не выбран'

  const ruleListRows = useMemo(() => {
    return state.automationRules.map((rule) => ({
      key: rule.id,
      ruleId: rule.id,
      product:
        state.catalog.find((product) => product.id === rule.productId)?.name ?? rule.productId,
      minStock: formatInteger(rule.minStock),
      orderQty: formatInteger(rule.orderQty),
      enabled: rule.enabled,
    }))
  }, [state.automationRules, state.catalog])

  const stockByStore = useMemo(() => {
    if (!productId || scope !== 'single') return []
    return state.stores.map((store) => ({
      storeId: store.id,
      name: store.name,
      quantity: getStoreStockQuantity(store, productId),
    }))
  }, [productId, scope, state.stores])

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

  const previewRows = useMemo(() => {
    if (!previewLines) return []
    return previewLines.map((line) => ({
      key: `${line.storeId}-${line.productId}-${line.ruleId}`,
      store: state.stores.find((store) => store.id === line.storeId)?.name ?? line.storeId,
      product:
        state.catalog.find((product) => product.id === line.productId)?.name ?? line.productId,
      quantity: formatInteger(line.quantity),
      description: line.description,
    }))
  }, [previewLines, state.catalog, state.stores])

  const scopeOptions = useMemo(() => {
    const options: { value: AutomationRuleScope; label: string }[] = [
      { value: 'single', label: 'Один товар' },
    ]
    if (hasAutomationUnlock(state, 'scope-stall-five')) {
      options.push({ value: 'stallCatalog', label: 'Весь ларёк (до 5 SKU)' })
    }
    if (hasAutomationUnlock(state, 'scope-full-catalog')) {
      options.push({ value: 'fullCatalog', label: 'Весь каталог этапа' })
    }
    if (hasAutomationUnlock(state, 'tier-abc')) {
      options.push({ value: 'abc', label: 'Классы ABC' })
    }
    return options
  }, [state])

  const orderModeOptions = useMemo(() => {
    const options: { value: AutomationOrderMode; label: string }[] = [
      { value: 'fixed', label: 'Порог и фиксированный заказ' },
    ]
    if (hasAutomationUnlock(state, 'act-fill-to')) {
      options.push({ value: 'fillTo', label: 'Довести до уровня' })
    }
    if (hasAutomationUnlock(state, 'cond-days-cover')) {
      options.push({ value: 'daysCover', label: 'Запас в днях (спрос)' })
      if (
        hasAutomationUnlock(state, 'stats-window-7') ||
        hasAutomationUnlock(state, 'stats-window-30')
      ) {
        options.push({ value: 'statsAvg', label: 'Запас по статистике продаж' })
      }
    }
    if (hasAutomationUnlock(state, 'param-from-demand')) {
      options.push({ value: 'demandFactor', label: 'Порог из спроса (множитель)' })
    }
    return options
  }, [state])

  function buildRuleFromForm(): AutomationRule | null {
    if (!productId || minStock == null || orderQty == null) return null

    return {
      id: editingRuleId,
      productId,
      minStock,
      orderQty,
      enabled,
      scope,
      orderMode,
      considerPending: hasAutomationUnlock(state, 'cond-pending') ? considerPending : undefined,
      targetStock: targetStock ?? undefined,
      coverDays: coverDays ?? undefined,
      demandFactor: demandFactor ?? undefined,
    }
  }

  function loadRuleIntoForm(rule: AutomationRule): void {
    setEditingRuleId(rule.id)
    setProductId(rule.productId)
    setMinStock(rule.minStock)
    setOrderQty(rule.orderQty)
    setEnabled(rule.enabled)
    setScope(rule.scope ?? 'single')
    setOrderMode(rule.orderMode ?? 'fixed')
    setConsiderPending(rule.considerPending ?? false)
    setTargetStock(rule.targetStock ?? null)
    setCoverDays(rule.coverDays ?? null)
    setDemandFactor(rule.demandFactor ?? null)
    setPreviewLines(null)
  }

  function loadDraftRule(ruleId: string): void {
    const draft = blankRuleForm()
    setEditingRuleId(ruleId)
    setProductId(draft.productId || state.catalog[0]?.id || '')
    setMinStock(draft.minStock)
    setOrderQty(draft.orderQty)
    setEnabled(draft.enabled)
    setScope(draft.scope!)
    setOrderMode(draft.orderMode!)
    setConsiderPending(draft.considerPending ?? false)
    setTargetStock(null)
    setCoverDays(null)
    setDemandFactor(null)
    setPreviewLines(null)
  }

  function handleSaveRule(): void {
    const rule = buildRuleFromForm()
    if (!rule) return
    runDomainAction((current: SimulationState) => setAutomationRule(current, rule))
  }

  function handleRunOnce(): void {
    const rule = buildRuleFromForm()
    if (!rule) return
    runDomainAction((current: SimulationState) => {
      const withRule = setAutomationRule(current, { ...rule, enabled: true })
      return runAutomation(withRule, {
        at: new Date().toISOString(),
        idFactory: createOperationId,
        onlyRuleIds: [editingRuleId],
      })
    })
    setEnabled(true)
  }

  function handleDryPreview(): void {
    const rule = buildRuleFromForm()
    if (!rule) return
    const withRule = setAutomationRule(state, { ...rule, enabled: true })
    setPreviewLines(
      previewAutomation(withRule, {
        onlyRuleIds: [editingRuleId],
      }),
    )
  }

  function handleAddRule(): void {
    if (atSlotLimit) return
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

  const threshold = minStock != null ? formatInteger(minStock) : '—'
  const orderAmount = orderQty != null ? formatInteger(orderQty) : '—'
  const editorDisabled = !hasCore

  const rulesPanel = (
    <>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Правила хранятся в состоянии симулятора (и в JSON при экспорте). Ниже — полный список; форма
        редактирует одно выбранное правило. Журнал срабатываний — в конце страницы и в истории
        операций.
      </Typography.Paragraph>

      <Card
        title="Все правила автозаказа"
        size="small"
        extra={
          <Tooltip
            title={
              atSlotLimit
                ? `Достигнут лимит политик (${maxRuleSlots}). Купите дополнительные слоты в дереве улучшений.`
                : undefined
            }
          >
            <Button type="primary" onClick={handleAddRule} disabled={editorDisabled || atSlotLimit}>
              Добавить правило
            </Button>
          </Tooltip>
        }
      >
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          При симуляции дней выполняются все правила со статусом «Включено». На каждый товар в
          правиле проверяется остаток в каждом магазине.
          {hasCore ? (
            <>
              {' '}
              Слотов правил: {state.automationRules.length} / {maxRuleSlots}.
            </>
          ) : null}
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
                    disabled={editorDisabled}
                    onClick={() => {
                      const rule = state.automationRules.find((item) => item.id === row.ruleId)
                      if (rule) loadRuleIntoForm(rule)
                    }}
                  >
                    {row.ruleId === editingRuleId ? 'Редактируется' : 'Изменить'}
                  </Button>
                  <Button
                    size="small"
                    danger
                    disabled={editorDisabled}
                    onClick={() => handleDeleteRule(row.ruleId)}
                  >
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
        <fieldset disabled={editorDisabled} style={{ border: 'none', margin: 0, padding: 0 }}>
          <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
            Для <strong>каждого магазина</strong> сети: если остаток товара{' '}
            <strong>меньше порога</strong>, оформляется заказ на указанное количество (оплата сразу,
            прибытие на следующий день симуляции).
          </Typography.Paragraph>

          <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
            {scopeOptions.length > 1 ? (
              <div>
                <Typography.Text strong>Охват товаров</Typography.Text>
                <Select
                  aria-label="Охват товаров"
                  value={scope}
                  onChange={setScope}
                  style={{ width: '100%', maxWidth: 360, marginTop: 8, display: 'block' }}
                  options={scopeOptions}
                />
              </div>
            ) : null}

            {scope === 'single' ? (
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
            ) : null}

            {orderModeOptions.length > 1 ? (
              <div>
                <Typography.Text strong>Способ расчёта заказа</Typography.Text>
                <Select
                  aria-label="Способ расчёта заказа"
                  value={orderMode}
                  onChange={setOrderMode}
                  style={{ width: '100%', maxWidth: 400, marginTop: 8, display: 'block' }}
                  options={orderModeOptions}
                />
              </div>
            ) : null}

            <Row gutter={[24, 16]}>
              {(orderMode === 'fixed' || orderMode === 'fillTo') && (
                <Col xs={24} sm={12} md={10}>
                  <Typography.Text strong>
                    {orderMode === 'fillTo' ? 'Минимальный порог, шт.' : 'Порог остатка, шт.'}
                  </Typography.Text>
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
              )}

              {orderMode === 'fixed' ? (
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
              ) : null}

              {orderMode === 'fillTo' && hasAutomationUnlock(state, 'act-fill-to') ? (
                <Col xs={24} sm={12} md={10}>
                  <Typography.Text strong>Целевой остаток, шт.</Typography.Text>
                  <InputNumber
                    min={1}
                    value={targetStock}
                    onChange={(value) => setTargetStock(toInputNumberValue(value))}
                    aria-label="Целевой остаток, шт."
                    addonAfter="шт."
                    style={{ width: '100%', maxWidth: 200 }}
                    {...groupedInputNumberProps}
                  />
                </Col>
              ) : null}

              {(orderMode === 'daysCover' || orderMode === 'statsAvg') &&
              hasAutomationUnlock(state, 'cond-days-cover') ? (
                <Col xs={24} sm={12} md={10}>
                  <Typography.Text strong>Запас, дней</Typography.Text>
                  <InputNumber
                    min={1}
                    value={coverDays}
                    onChange={(value) => setCoverDays(toInputNumberValue(value))}
                    aria-label="Запас в днях"
                    addonAfter="дн."
                    style={{ width: '100%', maxWidth: 200 }}
                    {...groupedInputNumberProps}
                  />
                </Col>
              ) : null}

              {orderMode === 'demandFactor' && hasAutomationUnlock(state, 'param-from-demand') ? (
                <Col xs={24} sm={12} md={10}>
                  <Typography.Text strong>Множитель дневного спроса</Typography.Text>
                  <InputNumber
                    min={0.1}
                    step={0.1}
                    value={demandFactor}
                    onChange={(value) => setDemandFactor(toInputNumberValue(value))}
                    aria-label="Множитель спроса"
                    style={{ width: '100%', maxWidth: 200 }}
                    {...groupedInputNumberProps}
                  />
                </Col>
              ) : null}
            </Row>

            {hasAutomationUnlock(state, 'cond-pending') ? (
              <Space>
                <Switch
                  checked={considerPending}
                  onChange={setConsiderPending}
                  aria-label="Учитывать товар в пути"
                />
                <span>
                  <Typography.Text>Учитывать товар в пути</Typography.Text>
                  <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                    К остатку добавляются оплаченные, но ещё не прибывшие поставки
                  </Typography.Text>
                </span>
              </Space>
            ) : null}

            {stockByStore.length > 0 ? (
              <Typography.Paragraph style={{ marginBottom: 0 }}>
                <Typography.Text type="secondary">
                  Сейчас на складах «{productName}»:{' '}
                </Typography.Text>
                {stockByStore.map((item, index) => (
                  <span key={item.storeId}>
                    {index > 0 ? '; ' : null}
                    {item.name} — {formatInteger(item.quantity)} шт.
                    {item.quantity < (minStock ?? 0) ? (
                      <Typography.Text type="warning"> (ниже порога)</Typography.Text>
                    ) : null}
                  </span>
                ))}
              </Typography.Paragraph>
            ) : null}

            <Card size="small" type="inner" title="Как сработает это правило">
              <Typography.Paragraph style={{ marginBottom: 0 }}>
                {scope === 'single' ? (
                  <>
                    Товар «<strong>{productName}</strong>» · в каждом магазине: если остаток{' '}
                    <strong>&lt; {threshold} шт.</strong> → заказать{' '}
                    <strong>{orderAmount} шт.</strong>
                  </>
                ) : (
                  <>
                    Охват: <strong>{scopeOptions.find((o) => o.value === scope)?.label}</strong> ·
                    режим:{' '}
                    <strong>{orderModeOptions.find((o) => o.value === orderMode)?.label}</strong>
                  </>
                )}{' '}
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
        </fieldset>
      </Card>

      {hasAutomationUnlock(state, 'preview-dry') && hasCore ? (
        <Card title="Пробный прогон" size="small">
          <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
            План заказов без списания денег и без записи в журнал — только для проверки настроек.
          </Typography.Paragraph>
          <Space orientation="vertical" style={{ width: '100%' }} size="middle">
            <Button onClick={handleDryPreview}>Пробный прогон выбранного правила</Button>
            <Table
              size="small"
              pagination={false}
              locale={{ emptyText: 'Запустите пробный прогон, чтобы увидеть план заказов' }}
              dataSource={previewRows}
              columns={[
                { title: 'Магазин', dataIndex: 'store', key: 'store' },
                { title: 'Товар', dataIndex: 'product', key: 'product' },
                { title: 'Кол-во', dataIndex: 'quantity', key: 'quantity' },
                { title: 'Описание', dataIndex: 'description', key: 'description' },
              ]}
              components={{
                table: (props) => <table {...props} aria-label="План пробного прогона" />,
              }}
            />
          </Space>
        </Card>
      ) : null}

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
    </>
  )

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Tabs
        defaultActiveKey="upgrades"
        items={[
          {
            key: 'upgrades',
            label: 'Дерево улучшений',
            children: (
              <AutomationUpgradeTree
                state={state}
                runDomainAction={runDomainAction}
                showCoreHint={!hasCore}
              />
            ),
          },
          {
            key: 'rules',
            label: hasCore ? (
              'Правила автоматики'
            ) : (
              <Tooltip title="Сначала купите модуль автозаказа в дереве улучшений">
                <span>Правила автоматики</span>
              </Tooltip>
            ),
            disabled: !hasCore,
            children: rulesPanel,
          },
        ]}
      />
    </Space>
  )
}
