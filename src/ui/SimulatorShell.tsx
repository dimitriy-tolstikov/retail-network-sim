import { Alert, Drawer, Modal, Space } from 'antd'
import { useMemo, useState } from 'react'
import type { SimulationState } from '@/domain'
import { useSimulationState } from '@/app/useSimulationState'
import { AppChrome } from '@/ui/components/AppChrome'
import { SimulationToolbar } from '@/ui/components/SimulationToolbar'
import { StatusBar } from '@/ui/components/StatusBar'
import { StorePointSelector } from '@/ui/components/StorePointSelector'
import { type ScreenKey } from '@/ui/constants'
import { AdaptationScreen } from '@/ui/screens/AdaptationScreen'
import { AutomationScreen } from '@/ui/screens/AutomationScreen'
import { OperationsScreen } from '@/ui/screens/OperationsScreen'
import { OverviewScreen } from '@/ui/screens/OverviewScreen'
import { HelpScreen } from '@/ui/screens/HelpScreen'
import { SettingsScreen } from '@/ui/screens/SettingsScreen'
import { AnalyticsScreen } from '@/ui/screens/AnalyticsScreen'
import { CityMapScreen } from '@/ui/screens/CityMapScreen'
import { StagesScreen } from '@/ui/screens/StagesScreen'
import { TotalsScreen } from '@/ui/screens/TotalsScreen'

export interface SimulatorShellProps {
  initialState?: SimulationState
}

function formatAdaptationSummary(state: SimulationState): string {
  const values = Object.values(state.adaptation.demandMultipliers)
  if (values.length === 0) return '×1.00'
  const min = Math.min(...values)
  const max = Math.max(...values)
  const fmt = (n: number) => `×${n.toFixed(2)}`
  return min === max ? fmt(min) : `${fmt(min)}–${fmt(max)}`
}

export function SimulatorShell({ initialState }: SimulatorShellProps) {
  const { state, error, clearError, runDomainAction, exportJson, importJson, resetState } =
    useSimulationState(initialState)
  const [screen, setScreen] = useState<ScreenKey>('overview')
  const [adaptationOpen, setAdaptationOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [activeStoreId, setActiveStoreId] = useState(() => state.stores[0]?.id ?? '')

  const effectiveActiveStoreId = useMemo(() => {
    if (state.stores.some((store) => store.id === activeStoreId)) {
      return activeStoreId
    }
    return state.stores[0]?.id ?? ''
  }, [state.stores, activeStoreId])

  const adaptationSummary = useMemo(() => formatAdaptationSummary(state), [state])

  const screenProps = {
    state,
    runDomainAction,
    onNavigate: setScreen,
    activeStoreId: effectiveActiveStoreId,
    setActiveStoreId,
  }

  return (
    <AppChrome
      activeScreen={screen}
      onNavigate={setScreen}
      adaptationSummary={adaptationSummary}
      onOpenAdaptation={() => setAdaptationOpen(true)}
      onOpenSettings={() => setSettingsOpen(true)}
      onOpenHelp={() => setHelpOpen(true)}
      metrics={<StatusBar state={state} />}
      simulation={<SimulationToolbar runDomainAction={runDomainAction} />}
    >
      {error ? (
        <Alert type="error" showIcon closable onClose={clearError} title={error} role="alert" />
      ) : null}

      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <StorePointSelector
          state={state}
          value={effectiveActiveStoreId}
          onChange={setActiveStoreId}
        />
        {screen === 'overview' ? <OverviewScreen {...screenProps} /> : null}
        {screen === 'operations' ? <OperationsScreen {...screenProps} /> : null}
        {screen === 'totals' ? <TotalsScreen {...screenProps} /> : null}
        {screen === 'automation' ? <AutomationScreen {...screenProps} /> : null}
        {screen === 'stages' ? <StagesScreen {...screenProps} /> : null}
        {screen === 'city' ? <CityMapScreen {...screenProps} /> : null}
        {screen === 'analytics' ? <AnalyticsScreen {...screenProps} /> : null}
      </Space>

      <Drawer
        title="Адаптация спроса"
        placement="right"
        width={Math.min(440, typeof window !== 'undefined' ? window.innerWidth : 440)}
        open={adaptationOpen}
        onClose={() => setAdaptationOpen(false)}
        destroyOnHidden
      >
        <AdaptationScreen {...screenProps} />
      </Drawer>

      <Modal
        title="Справка"
        open={helpOpen}
        onCancel={() => setHelpOpen(false)}
        footer={null}
        centered
        width="calc(100vw - 32px)"
        styles={{
          container: {
            maxHeight: 'calc(100vh - 32px)',
            display: 'flex',
            flexDirection: 'column',
          },
          body: {
            flex: '1 1 auto',
            minHeight: 0,
            overflow: 'auto',
          },
        }}
        destroyOnHidden
      >
        <HelpScreen />
      </Modal>

      <Modal
        title="Настройки"
        open={settingsOpen}
        onCancel={() => setSettingsOpen(false)}
        footer={null}
        centered
        width="calc(100vw - 32px)"
        styles={{
          container: {
            maxHeight: 'calc(100vh - 32px)',
            display: 'flex',
            flexDirection: 'column',
          },
          body: {
            flex: '1 1 auto',
            minHeight: 0,
            overflow: 'auto',
          },
        }}
        destroyOnHidden
      >
        <SettingsScreen
          {...screenProps}
          onExport={exportJson}
          onImport={importJson}
          onReset={resetState}
          onNavigate={(next) => {
            setSettingsOpen(false)
            setScreen(next)
          }}
        />
      </Modal>
    </AppChrome>
  )
}
