import { QuestionCircleOutlined, SettingOutlined } from '@ant-design/icons'
import { Button } from 'antd'
import type { ReactNode } from 'react'
import { APP_TITLE, type ScreenKey } from '@/ui/constants'
import { ScreenNav } from '@/ui/components/ScreenNav'

export interface AppChromeProps {
  activeScreen: ScreenKey
  onNavigate: (screen: ScreenKey) => void
  adaptationSummary: string
  onOpenAdaptation: () => void
  onOpenSettings: () => void
  onOpenHelp: () => void
  metrics: ReactNode
  simulation: ReactNode
  children: ReactNode
}

export function AppChrome({
  activeScreen,
  onNavigate,
  adaptationSummary,
  onOpenAdaptation,
  onOpenSettings,
  onOpenHelp,
  metrics,
  simulation,
  children,
}: AppChromeProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
      <header className="app-chrome-header" role="banner">
        {/*
          Wide:  title | nav | actions
          Narrow: title …… actions
                  nav (full width, left)
        */}
        <div className="app-chrome-top">
          <h1 className="app-chrome-title">{APP_TITLE}</h1>
          <div className="app-chrome-actions">
            <Button onClick={onOpenAdaptation} aria-label={`Адаптация ${adaptationSummary}`}>
              Адаптация
              <span className="adaptation-summary">{adaptationSummary}</span>
            </Button>
            <Button
              type="default"
              icon={<QuestionCircleOutlined />}
              aria-label="Справка"
              title="Справка"
              onClick={onOpenHelp}
            />
            <Button
              type="default"
              icon={<SettingOutlined />}
              aria-label="Настройки"
              title="Настройки"
              onClick={onOpenSettings}
            />
          </div>
        </div>

        <div className="app-chrome-nav">
          <ScreenNav active={activeScreen} onChange={onNavigate} />
        </div>

        <div className="app-chrome-strip app-chrome-bar">
          {metrics}
          {simulation}
        </div>
      </header>

      {children}
    </div>
  )
}
