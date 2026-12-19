import { Button, Card, InputNumber, Space, Typography } from 'antd'
import { useState } from 'react'
import { applyWithdraw, formatMoney, type SimulationState } from '@/domain'
import { createOperationId } from '@/ui/constants'
import { groupedInputNumberProps, toInputNumberValue } from '@/ui/numberFormat'

export interface OwnerWithdrawPanelProps {
  state: SimulationState
  runDomainAction: (action: (current: SimulationState) => SimulationState) => void
  activeStoreId: string
}

export function OwnerWithdrawPanel({
  state,
  runDomainAction,
  activeStoreId,
}: OwnerWithdrawPanelProps) {
  const [withdrawRubles, setWithdrawRubles] = useState<number | null>(10)

  const store =
    state.stores.find((item) => item.id === activeStoreId) ?? state.stores[0] ?? undefined

  function handleWithdraw(): void {
    if (!store || withdrawRubles == null) return
    const amountCents = Math.round(withdrawRubles * 100)
    runDomainAction((current) =>
      applyWithdraw(current, {
        storeId: store.id,
        amountCents,
        at: new Date().toISOString(),
        operationId: createOperationId(),
      }),
    )
  }

  if (!store) return null

  return (
    <Card title="Вывод средств владельцу" size="small">
      <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
        Перевод с общего счёта компании на личные средства владельца. Запись появится в истории
        операций.
      </Typography.Paragraph>
      <Space wrap align="center">
        <Typography.Text type="secondary">
          На счёте компании: <strong>{formatMoney(state.companyCashCents)}</strong>
        </Typography.Text>
        <InputNumber
          min={0.01}
          step={1}
          value={withdrawRubles}
          onChange={(value) => setWithdrawRubles(toInputNumberValue(value))}
          aria-label="Сумма вывода"
          {...groupedInputNumberProps}
        />
        <Typography.Text type="secondary">₽</Typography.Text>
        <Button onClick={handleWithdraw}>Вывести средства</Button>
      </Space>
    </Card>
  )
}
