import { Card, Typography } from 'antd'
import type { AutomationRuleFormController } from './useAutomationRuleForm'

interface AutomationRuleSummaryProps {
  form: AutomationRuleFormController
}

export function AutomationRuleSummary({ form }: AutomationRuleSummaryProps) {
  const { scope, productName, threshold, orderAmount, scopeOptions, orderMode, orderModeOptions } =
    form

  return (
    <Card size="small" type="inner" title="Как сработает это правило">
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        {scope === 'single' ? (
          <>
            Товар «<strong>{productName}</strong>» · в каждом магазине: если остаток{' '}
            <strong>&lt; {threshold} шт.</strong> → заказать <strong>{orderAmount} шт.</strong>
          </>
        ) : (
          <>
            Охват: <strong>{scopeOptions.find((o) => o.value === scope)?.label}</strong> · режим:{' '}
            <strong>{orderModeOptions.find((o) => o.value === orderMode)?.label}</strong>
          </>
        )}{' '}
        (деньги спишутся сразу, товар приедет завтра по календарю симуляции).
      </Typography.Paragraph>
    </Card>
  )
}
