import { Card, Table, Typography } from 'antd'
import { useMemo } from 'react'
import type { SimulationState } from '@/domain'
import { OPERATION_LABELS } from '@/ui/constants'
import { formatOperationDateTime } from '@/ui/formatDateTime'

interface AutomationJournalProps {
  state: SimulationState
}

export function AutomationJournal({ state }: AutomationJournalProps) {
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

  return (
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
  )
}
