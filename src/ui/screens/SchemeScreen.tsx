import { Card, Space, Typography } from 'antd'
import { getStageLabel } from '@/domain'
import { StageSchemeDiagram } from '@/ui/components/StageSchemeDiagram'
import type { ScreenProps } from './types'

export function SchemeScreen({ state }: ScreenProps) {
  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Визуальная схема текущей конфигурации на этапе «{getStageLabel(state.stage)}».
      </Typography.Paragraph>
      <Card size="small">
        <StageSchemeDiagram state={state} />
      </Card>
    </Space>
  )
}
