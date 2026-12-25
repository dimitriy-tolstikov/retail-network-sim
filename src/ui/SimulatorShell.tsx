import { Alert, Button, Drawer, Modal, Skeleton, Space, Typography } from 'antd'
import { lazy, Suspense, useMemo, useState } from 'react'
import {
  clearSimulationNotice,
  formatMoney,
  getCreditLimitCents,
  getDebtCents,
  getSellableAssets,
  repayDebt,
  sellAsset,
  takeCredit,
  type SimulationState,
} from '@/domain'
import { createOperationId } from '@/ui/constants'
import { useSimulationState } from '@/app/useSimulationState'
import { AppChrome } from '@/ui/components/AppChrome'
import { SimulationToolbar } from '@/ui/components/SimulationToolbar'
import { StatusBar } from '@/ui/components/StatusBar'
import { type ScreenKey } from '@/ui/constants'
import { AdaptationScreen } from '@/ui/screens/AdaptationScreen'
import { AutomationScreen } from '@/ui/screens/AutomationScreen'
import { OperationsScreen } from '@/ui/screens/OperationsScreen'
import { OverviewScreen } from '@/ui/screens/OverviewScreen'
import { HelpScreen } from '@/ui/screens/HelpScreen'
import { SettingsScreen } from '@/ui/screens/SettingsScreen'
import { StoresScreen } from '@/ui/screens/StoresScreen'
import { StagesScreen } from '@/ui/screens/StagesScreen'
import { TotalsScreen } from '@/ui/screens/TotalsScreen'

// Analytics pulls in @ant-design/plots (~2 MB), so it is loaded on demand.
const AnalyticsScreen = lazy(() =>
  import('@/ui/screens/AnalyticsScreen').then((module) => ({
    default: module.AnalyticsScreen,
  })),
)

function AnalyticsScreenFallback() {
  return (
    <div role="status" aria-label="Загрузка аналитики" aria-busy="true">
      <Space orientation="vertical" size="large" style={{ width: '100%' }}>
        <Skeleton active title={false} paragraph={{ rows: 2 }} />
        <Skeleton active paragraph={{ rows: 6 }} />
        <Skeleton active paragraph={{ rows: 6 }} />
      </Space>
    </div>
  )
}

export interface SimulatorShellProps {
  initialState?: SimulationState
  /** State prepared by the boot gate; takes precedence over storage on first render. */
  preloadedState?: SimulationState
}

function formatAdaptationSummary(state: SimulationState): string {
  const values = Object.values(state.adaptation.demandMultipliers)
  if (values.length === 0) return '×1.00'
  const min = Math.min(...values)
  const max = Math.max(...values)
  const fmt = (n: number) => `×${n.toFixed(2)}`
  return min === max ? fmt(min) : `${fmt(min)}–${fmt(max)}`
}

export function SimulatorShell({ initialState, preloadedState }: SimulatorShellProps) {
  const { state, error, clearError, runDomainAction, exportJson, importJson, resetState } =
    useSimulationState(initialState, preloadedState)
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

      {getDebtCents(state) > 0 ? (
        <Alert
          type="error"
          showIcon
          role="alert"
          title={`Долг компании: ${formatMoney(getDebtCents(state))} (просрочка ${state.debtOverdueDays ?? 0} дн., лимит кредита ${formatMoney(getCreditLimitCents(state))}, 1%/день)`}
          description={
            <Space orientation="vertical" size="small" style={{ width: '100%' }}>
              <Typography.Text>
                {state.lastRunNotice?.message ??
                  'Симуляция продолжается: продажи идут, но долг растёт. Через 7 дней просрочки коллекторы изымут обеспечение по 40% стоимости — сначала лишнюю кассу, апгрейды, точку, в пределе — сам этап.'}
              </Typography.Text>
              <Space wrap>
                <Button
                  size="small"
                  disabled={getCreditLimitCents(state) - getDebtCents(state) <= 0}
                  onClick={() =>
                    runDomainAction((current) =>
                      takeCredit(current, {
                        amountCents: Math.min(
                          getCreditLimitCents(current) - getDebtCents(current),
                          5_000_000,
                        ),
                        at: new Date().toISOString(),
                        operationId: createOperationId(),
                      }),
                    )
                  }
                >
                  Взять кредит
                </Button>
                <Button
                  size="small"
                  disabled={state.companyCashCents <= 0}
                  onClick={() =>
                    runDomainAction((current) =>
                      repayDebt(current, {
                        at: new Date().toISOString(),
                        operationId: createOperationId(),
                      }),
                    )
                  }
                >
                  Погасить из кассы
                </Button>
                {getSellableAssets(state)
                  .filter(
                    (asset, index, all) => all.findIndex((a) => a.kind === asset.kind) === index,
                  )
                  .map((asset) => (
                    <Button
                      key={asset.kind}
                      size="small"
                      onClick={() =>
                        runDomainAction((current) =>
                          sellAsset(current, {
                            kind: asset.kind,
                            at: new Date().toISOString(),
                            operationId: createOperationId(),
                          }),
                        )
                      }
                    >
                      Продать: {asset.label} ({formatMoney(asset.voluntaryValueCents)})
                    </Button>
                  ))}
                <Button size="small" danger onClick={() => resetState()}>
                  Начать новую симуляцию
                </Button>
              </Space>
            </Space>
          }
        />
      ) : state.lastRunNotice ? (
        <Alert
          type="warning"
          showIcon
          closable
          onClose={() => runDomainAction(clearSimulationNotice)}
          title={`Симуляция остановлена на дне ${state.lastRunNotice.day}: ${state.lastRunNotice.message}`}
          role="alert"
        />
      ) : null}

      <div
        role="tabpanel"
        id={`screen-panel-${screen}`}
        aria-labelledby={`screen-tab-${screen}`}
        tabIndex={0}
      >
        <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
          {screen === 'overview' ? <OverviewScreen {...screenProps} /> : null}
          {screen === 'operations' ? <OperationsScreen {...screenProps} /> : null}
          {screen === 'totals' ? <TotalsScreen {...screenProps} /> : null}
          {screen === 'automation' ? <AutomationScreen {...screenProps} /> : null}
          {screen === 'stages' ? <StagesScreen {...screenProps} /> : null}
          {screen === 'stores' ? <StoresScreen {...screenProps} /> : null}
          {screen === 'analytics' ? (
            <Suspense fallback={<AnalyticsScreenFallback />}>
              <AnalyticsScreen {...screenProps} />
            </Suspense>
          ) : null}
        </Space>
      </div>

      <Drawer
        title="Адаптация спроса"
        placement="right"
        // `size` accepts a number and maps to the panel width on left/right
        // placements; `width` is deprecated in Ant Design 6.
        size={Math.min(440, typeof window !== 'undefined' ? window.innerWidth : 440)}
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
