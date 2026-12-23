import { Button, Card, Space, Table, Tag, Tooltip, Typography } from 'antd'
import { useMemo } from 'react'
import { formatInteger, type SimulationState } from '@/domain'
import type { AutomationRuleFormController } from './useAutomationRuleForm'

interface AutomationRuleListProps {
  state: SimulationState
  form: AutomationRuleFormController
}

export function AutomationRuleList({ state, form }: AutomationRuleListProps) {
  const {
    atSlotLimit,
    editorDisabled,
    editingRuleId,
    handleAddRule,
    handleDeleteRule,
    hasCore,
    loadRuleIntoForm,
    maxRuleSlots,
  } = form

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

  return (
    <Card
      title="Все правила автозаказа"
      size="small"
      extra={
        <Tooltip
          title={
            atSlotLimit
              ? `Достигнут лимит политик (${maxRuleSlots}). Докупите память сервера в дереве улучшений.`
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
        При симуляции дней выполняются все правила со статусом «Включено». На каждый товар в правиле
        проверяется остаток в каждом магазине.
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
  )
}
