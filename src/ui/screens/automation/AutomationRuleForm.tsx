import { Button, Card, Select, Space, Switch, Typography } from 'antd'
import type { SimulationState } from '@/domain'
import { AutomationOrderFields } from './AutomationOrderFields'
import { AutomationRuleSummary } from './AutomationRuleSummary'
import { AutomationStockHint } from './AutomationStockHint'
import type { AutomationRuleFormController } from './useAutomationRuleForm'

interface AutomationRuleFormProps {
  state: SimulationState
  form: AutomationRuleFormController
}

export function AutomationRuleForm({ state, form }: AutomationRuleFormProps) {
  const {
    editorDisabled,
    isPersisted,
    scope,
    setScope,
    scopeOptions,
    productId,
    setProductId,
    orderMode,
    setOrderMode,
    orderModeOptions,
    enabled,
    setEnabled,
    handleSaveRule,
    handleRunOnce,
  } = form

  return (
    <Card
      title={isPersisted ? 'Редактирование выбранного правила' : 'Новое правило (ещё не сохранено)'}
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

          <AutomationOrderFields state={state} form={form} />

          <AutomationStockHint state={state} form={form} />

          <AutomationRuleSummary form={form} />

          <Space wrap align="center" size="middle">
            <Space>
              <Switch checked={enabled} onChange={setEnabled} aria-label="Правило включено" />
              <span>
                <Typography.Text>Включено</Typography.Text>
                <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                  Учитывается при «Следующий день» и пакетной симуляции (меню «Ещё»)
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
  )
}
