import { Button } from 'antd'
import { SCREEN_OPTIONS, type ScreenKey } from '@/ui/constants'

export interface ScreenNavProps {
  active: ScreenKey
  onChange: (screen: ScreenKey) => void
}

export function ScreenNav({ active, onChange }: ScreenNavProps) {
  return (
    <div
      role="tablist"
      aria-label="Навигация по экранам"
      className="screen-nav"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 6,
        minWidth: 0,
      }}
    >
      {SCREEN_OPTIONS.map((option) => {
        const isActive = active === option.value
        return (
          <Button
            key={option.value}
            type={isActive ? 'primary' : 'default'}
            size="small"
            className={isActive ? 'screen-nav-tab screen-nav-tab--active' : 'screen-nav-tab'}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        )
      })}
    </div>
  )
}
