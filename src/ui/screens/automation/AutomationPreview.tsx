import { Button, Card, Space, Table, Typography } from 'antd'
import { useMemo } from 'react'
import { formatInteger, type SimulationState } from '@/domain'
import type { AutomationRuleFormController } from './useAutomationRuleForm'

interface AutomationPreviewProps {
  state: SimulationState
  form: AutomationRuleFormController
}

export function AutomationPreview({ state, form }: AutomationPreviewProps) {
  const { previewLines, handleDryPreview } = form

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

  return (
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
  )
}
