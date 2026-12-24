import { Card, Space, Typography } from 'antd'
import type { ImportJsonResult } from '@/app/useSimulationState'
import { PersistControls } from '@/ui/components/PersistControls'
import type { ScreenProps } from './types'

export interface SettingsScreenProps extends ScreenProps {
  onExport: () => string
  onImport: (json: string) => ImportJsonResult
  onReset: () => void
}

export function SettingsScreen({ onExport, onImport, onReset }: SettingsScreenProps) {
  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Card title="Состояние симулятора" size="small">
        <Typography.Paragraph type="secondary">
          Экспорт и импорт JSON нужны для бэкапа и проверки. Сброс возвращает симулятор к начальному
          состоянию.
        </Typography.Paragraph>
        <PersistControls onExport={onExport} onImport={onImport} onReset={onReset} />
      </Card>

      <Card title="Правила этапов" size="small">
        <Typography.Paragraph style={{ marginBottom: 0 }}>
          Переход на следующий этап доступен, когда выполнены все условия (логика «И»). Список
          условий и их статус видны на экране «Этапы».
        </Typography.Paragraph>
      </Card>
    </Space>
  )
}
