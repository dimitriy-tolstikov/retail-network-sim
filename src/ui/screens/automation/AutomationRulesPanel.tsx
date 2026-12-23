import { Typography } from 'antd'
import type { ScreenProps } from '../types'
import { AutomationJournal } from './AutomationJournal'
import { AutomationPreview } from './AutomationPreview'
import { AutomationRuleForm } from './AutomationRuleForm'
import { AutomationRuleList } from './AutomationRuleList'
import { useAutomationRuleForm } from './useAutomationRuleForm'

type AutomationRulesPanelProps = Pick<ScreenProps, 'state' | 'runDomainAction'>

export function AutomationRulesPanel({ state, runDomainAction }: AutomationRulesPanelProps) {
  const form = useAutomationRuleForm(state, runDomainAction)

  return (
    <>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Правила хранятся в состоянии симулятора (и в JSON при экспорте). Ниже — полный список; форма
        редактирует одно выбранное правило. Журнал срабатываний — в конце страницы и в истории
        операций.
      </Typography.Paragraph>

      <AutomationRuleList state={state} form={form} />

      <AutomationRuleForm state={state} form={form} />

      {form.hasCore ? <AutomationPreview state={state} form={form} /> : null}

      <AutomationJournal state={state} />
    </>
  )
}
