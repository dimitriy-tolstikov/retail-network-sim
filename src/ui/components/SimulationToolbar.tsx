import { Button, InputNumber, Space } from 'antd'
import { useState } from 'react'
import { simulateDays, type SimulationState } from '@/domain'
import { createOperationId, MONTH_DAYS } from '@/ui/constants'
import { groupedInputNumberProps, toInputNumberValue } from '@/ui/numberFormat'
import type { ScreenProps } from '@/ui/screens/types'

export interface SimulationToolbarProps {
  runDomainAction: ScreenProps['runDomainAction']
}

export function SimulationToolbar({ runDomainAction }: SimulationToolbarProps) {
  const [days, setDays] = useState<number | null>(1)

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
    <div
      aria-label="Управление симуляцией"
      className="app-chrome-simulation"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8,
        padding: '10px 14px',
        border: '1px solid #e8eef2',
        borderRadius: 8,
        background: '#fff',
      }}
    >
      <Space wrap size="small">
        <Button type="primary" onClick={() => handleSimulate(1)}>
          Следующий день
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
    </div>
  )
}
