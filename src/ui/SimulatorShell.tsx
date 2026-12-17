import { Alert, Space, Typography } from 'antd'
import { useState } from 'react'
import type { SimulationState } from '@/domain'
import { useSimulationState } from '@/app/useSimulationState'
import { ScreenNav } from '@/ui/components/ScreenNav'
import { StatusBar } from '@/ui/components/StatusBar'
import { type ScreenKey } from '@/ui/constants'
import { AdaptationScreen } from '@/ui/screens/AdaptationScreen'
import { AutomationScreen } from '@/ui/screens/AutomationScreen'
import { OperationsScreen } from '@/ui/screens/OperationsScreen'
import { OverviewScreen } from '@/ui/screens/OverviewScreen'
import { SchemeScreen } from '@/ui/screens/SchemeScreen'
import { SettingsScreen } from '@/ui/screens/SettingsScreen'
import { StagesScreen } from '@/ui/screens/StagesScreen'
import { TotalsScreen } from '@/ui/screens/TotalsScreen'

export interface SimulatorShellProps {
  initialState?: SimulationState
}

export function SimulatorShell({ initialState }: SimulatorShellProps) {
  const { state, error, clearError, runDomainAction, exportJson, importJson, resetState } =
    useSimulationState(initialState)
  const [screen, setScreen] = useState<ScreenKey>('overview')

  const screenProps = {
    state,
    runDomainAction,
    onNavigate: setScreen,
  }

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Retail Network Sim
      </Typography.Title>

      <StatusBar state={state} />

      <ScreenNav active={screen} onChange={setScreen} />

      {error ? (
        <Alert type="error" showIcon closable onClose={clearError} title={error} role="alert" />
      ) : null}

      {screen === 'overview' ? <OverviewScreen {...screenProps} /> : null}
      {screen === 'scheme' ? <SchemeScreen {...screenProps} /> : null}
      {screen === 'operations' ? <OperationsScreen {...screenProps} /> : null}
      {screen === 'totals' ? <TotalsScreen {...screenProps} /> : null}
      {screen === 'automation' ? <AutomationScreen {...screenProps} /> : null}
      {screen === 'adaptation' ? <AdaptationScreen {...screenProps} /> : null}
      {screen === 'stages' ? <StagesScreen {...screenProps} /> : null}
      {screen === 'settings' ? (
        <SettingsScreen
          {...screenProps}
          onExport={exportJson}
          onImport={importJson}
          onReset={resetState}
        />
      ) : null}
    </Space>
  )
}
