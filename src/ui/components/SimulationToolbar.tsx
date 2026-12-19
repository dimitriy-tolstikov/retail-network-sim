import { Button, InputNumber, Popover, Space } from 'antd'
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
  const [moreOpen, setMoreOpen] = useState(false)

  function handleSimulate(dayCount: number): void {
    runDomainAction((current: SimulationState) =>
      simulateDays(current, {
        days: dayCount,
        idFactory: createOperationId,
        nowIso: new Date().toISOString(),
      }),
    )
    setMoreOpen(false)
  }

  const morePanel = (
    <Space orientation="vertical" size="middle" style={{ minWidth: 220 }}>
      <Space wrap align="center">
        <InputNumber
          min={1}
          value={days}
          onChange={(value) => setDays(toInputNumberValue(value))}
          aria-label="Число дней симуляции"
          {...groupedInputNumberProps}
        />
        <Button
          size="small"
          onClick={() => {
            if (days != null) handleSimulate(days)
          }}
        >
          Симулировать дни
        </Button>
      </Space>
      <Button block size="small" onClick={() => handleSimulate(MONTH_DAYS)}>
        Симулировать месяц ({MONTH_DAYS} дн.)
      </Button>
    </Space>
  )

  return (
    <div aria-label="Управление симуляцией" className="app-chrome-simulation">
      <div className="app-chrome-simulation__actions">
        <Button type="primary" size="small" onClick={() => handleSimulate(1)}>
          Следующий день
        </Button>
        <Popover
          open={moreOpen}
          onOpenChange={setMoreOpen}
          trigger="click"
          placement="bottomRight"
          content={morePanel}
        >
          <Button size="small">Ещё</Button>
        </Popover>
      </div>
    </div>
  )
}
