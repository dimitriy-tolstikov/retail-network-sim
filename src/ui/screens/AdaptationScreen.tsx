import { Button, Card, Space, Table, Typography } from 'antd'
import { useMemo } from 'react'
import { formatInteger, getDailyDemand, resetAdaptation, type SimulationState } from '@/domain'
import type { ScreenProps } from './types'

export function AdaptationScreen({ state, runDomainAction }: ScreenProps) {
  const rows = useMemo(() => {
    return state.catalog.map((product) => ({
      key: product.id,
      name: product.name,
      baseline: formatInteger(state.adaptation.baselineDemand[product.id] ?? 0),
      multiplier: Number((state.adaptation.demandMultipliers[product.id] ?? 1).toFixed(3)),
      dailyDemand: formatInteger(getDailyDemand(state, product.id)),
    }))
  }, [state])

  function handleReset(): void {
    runDomainAction((current: SimulationState) => resetAdaptation(current))
  }

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Адаптация спроса меняет множители по накопленным продажам и влияет только на будущие дни
        симуляции. Базовый спрос и множители можно сбросить.
      </Typography.Paragraph>

      <Card
        title="Параметры спроса"
        size="small"
        extra={
          <Button danger onClick={handleReset}>
            Сбросить адаптацию
          </Button>
        }
      >
        <Table
          size="small"
          pagination={false}
          dataSource={rows}
          columns={[
            { title: 'Товар', dataIndex: 'name', key: 'name' },
            { title: 'Базовый спрос', dataIndex: 'baseline', key: 'baseline' },
            { title: 'Множитель', dataIndex: 'multiplier', key: 'multiplier' },
            { title: 'Спрос/день', dataIndex: 'dailyDemand', key: 'dailyDemand' },
          ]}
          components={{
            table: (props) => <table {...props} aria-label="Адаптация" />,
          }}
        />
      </Card>
    </Space>
  )
}
