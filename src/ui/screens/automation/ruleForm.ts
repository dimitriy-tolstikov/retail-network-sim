import type { AutomationRule } from '@/domain'

export const DEFAULT_RULE_ID = 'rule-auto-order-1'

export type AutomationRuleDraft = Pick<
  AutomationRule,
  | 'productId'
  | 'minStock'
  | 'orderQty'
  | 'enabled'
  | 'scope'
  | 'orderMode'
  | 'considerPending'
  | 'targetStock'
  | 'coverDays'
  | 'demandFactor'
>

export function pickInitialRuleId(rules: AutomationRule[]): string {
  const preferred = rules.find((rule) => rule.id === DEFAULT_RULE_ID)
  return preferred?.id ?? rules[0]?.id ?? DEFAULT_RULE_ID
}

export function blankRuleForm(): AutomationRuleDraft {
  return {
    productId: '',
    minStock: 5,
    orderQty: 10,
    enabled: false,
    scope: 'single',
    orderMode: 'fixed',
    considerPending: false,
  }
}
