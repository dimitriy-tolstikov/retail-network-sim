import { Button, Space } from 'antd'
import { SCREEN_OPTIONS, type ScreenKey } from '@/ui/constants'

export interface ScreenNavProps {
  active: ScreenKey
  onChange: (screen: ScreenKey) => void
}

export function ScreenNav({ active, onChange }: ScreenNavProps) {
  return (
    <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
      <Space wrap role="tablist" aria-label="Навигация по экранам">
        {SCREEN_OPTIONS.map((option) => (
          <Button
            key={option.value}
            type={active === option.value ? 'primary' : 'default'}
            role="tab"
            aria-selected={active === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </Space>
    </div>
  )
}
