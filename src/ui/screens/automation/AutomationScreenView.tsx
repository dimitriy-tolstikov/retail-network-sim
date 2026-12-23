import { Space, Tabs, Tooltip } from 'antd'
import { hasAutomationUnlock } from '@/domain'
import { AutomationUpgradeTree } from '@/ui/components/AutomationUpgradeTree'
import type { ScreenProps } from '../types'
import { AutomationRulesPanel } from './AutomationRulesPanel'

export function AutomationScreen({ state, runDomainAction }: ScreenProps) {
  const hasCore = hasAutomationUnlock(state, 'onec-core')

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Tabs
        defaultActiveKey="upgrades"
        items={[
          {
            key: 'upgrades',
            label: 'Дерево улучшений',
            children: (
              <AutomationUpgradeTree
                state={state}
                runDomainAction={runDomainAction}
                showCoreHint={!hasCore}
              />
            ),
          },
          {
            key: 'rules',
            label: hasCore ? (
              'Правила автоматики'
            ) : (
              <Tooltip title="Сначала купите 1С: Автоматизация в дереве улучшений">
                <span>Правила автоматики</span>
              </Tooltip>
            ),
            disabled: !hasCore,
            children: <AutomationRulesPanel state={state} runDomainAction={runDomainAction} />,
          },
        ]}
      />
    </Space>
  )
}
