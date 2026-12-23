import { useMemo, useState } from 'react'
import {
  formatInteger,
  getMaxAutomationRuleSlots,
  hasAutomationUnlock,
  previewAutomation,
  removeAutomationRule,
  runAutomation,
  setAutomationRule,
  type AutomationOrderMode,
  type AutomationRule,
  type AutomationRuleScope,
  type SimulationState,
} from '@/domain'
import { createAutomationRuleId, createOperationId } from '@/ui/constants'
import { blankRuleForm, pickInitialRuleId } from './ruleForm'

export function useAutomationRuleForm(
  state: SimulationState,
  runDomainAction: (action: (current: SimulationState) => SimulationState) => void,
) {
  const hasCore = hasAutomationUnlock(state, 'onec-core')
  const maxRuleSlots = getMaxAutomationRuleSlots(state)
  const atSlotLimit = state.automationRules.length >= maxRuleSlots

  const [editingRuleId, setEditingRuleId] = useState(() => pickInitialRuleId(state.automationRules))

  const editingRule = state.automationRules.find((rule) => rule.id === editingRuleId)

  const defaults = blankRuleForm()
  const [productId, setProductId] = useState(editingRule?.productId ?? state.catalog[0]?.id ?? '')
  const [minStock, setMinStock] = useState<number | null>(
    editingRule?.minStock ?? defaults.minStock,
  )
  const [orderQty, setOrderQty] = useState<number | null>(
    editingRule?.orderQty ?? defaults.orderQty,
  )
  const [enabled, setEnabled] = useState(editingRule?.enabled ?? defaults.enabled)
  const [scope, setScope] = useState<AutomationRuleScope>(editingRule?.scope ?? defaults.scope!)
  const [orderMode, setOrderMode] = useState<AutomationOrderMode>(
    editingRule?.orderMode ?? defaults.orderMode!,
  )
  const [considerPending, setConsiderPending] = useState(
    editingRule?.considerPending ?? defaults.considerPending ?? false,
  )
  const [targetStock, setTargetStock] = useState<number | null>(editingRule?.targetStock ?? null)
  const [coverDays, setCoverDays] = useState<number | null>(editingRule?.coverDays ?? null)
  const [demandFactor, setDemandFactor] = useState<number | null>(editingRule?.demandFactor ?? null)
  const [previewLines, setPreviewLines] = useState<ReturnType<typeof previewAutomation> | null>(
    null,
  )

  const isPersisted = state.automationRules.some((rule) => rule.id === editingRuleId)

  const productName = state.catalog.find((product) => product.id === productId)?.name ?? 'не выбран'

  const scopeOptions = useMemo(() => {
    const options: { value: AutomationRuleScope; label: string }[] = [
      { value: 'single', label: 'Один товар' },
    ]
    if (hasAutomationUnlock(state, 'scope-stall-five')) {
      options.push({ value: 'stallCatalog', label: 'Весь ларёк (до 5 SKU)' })
    }
    if (hasAutomationUnlock(state, 'scope-full-catalog')) {
      options.push({ value: 'fullCatalog', label: 'Весь каталог этапа' })
    }
    if (hasAutomationUnlock(state, 'tier-abc')) {
      options.push({ value: 'abc', label: 'Классы ABC' })
    }
    return options
  }, [state])

  const orderModeOptions = useMemo(() => {
    const options: { value: AutomationOrderMode; label: string }[] = [
      { value: 'fixed', label: 'Порог и фиксированный заказ' },
    ]
    if (hasAutomationUnlock(state, 'act-fill-to')) {
      options.push({ value: 'fillTo', label: 'Довести до уровня' })
    }
    if (hasAutomationUnlock(state, 'cond-days-cover')) {
      options.push({ value: 'daysCover', label: 'Запас в днях (спрос)' })
      if (hasAutomationUnlock(state, 'demand-analytics')) {
        options.push({ value: 'statsAvg', label: 'Запас по статистике продаж' })
      }
    }
    if (hasAutomationUnlock(state, 'demand-analytics')) {
      options.push({ value: 'demandFactor', label: 'Порог из спроса (множитель)' })
    }
    return options
  }, [state])

  function buildRuleFromForm(): AutomationRule | null {
    if (!productId || minStock == null || orderQty == null) return null

    return {
      id: editingRuleId,
      productId,
      minStock,
      orderQty,
      enabled,
      scope,
      orderMode,
      considerPending: hasAutomationUnlock(state, 'cond-pending') ? considerPending : undefined,
      targetStock: targetStock ?? undefined,
      coverDays: coverDays ?? undefined,
      demandFactor: demandFactor ?? undefined,
    }
  }

  function loadRuleIntoForm(rule: AutomationRule): void {
    setEditingRuleId(rule.id)
    setProductId(rule.productId)
    setMinStock(rule.minStock)
    setOrderQty(rule.orderQty)
    setEnabled(rule.enabled)
    setScope(rule.scope ?? 'single')
    setOrderMode(rule.orderMode ?? 'fixed')
    setConsiderPending(rule.considerPending ?? false)
    setTargetStock(rule.targetStock ?? null)
    setCoverDays(rule.coverDays ?? null)
    setDemandFactor(rule.demandFactor ?? null)
    setPreviewLines(null)
  }

  function loadDraftRule(ruleId: string): void {
    const draft = blankRuleForm()
    setEditingRuleId(ruleId)
    setProductId(draft.productId || state.catalog[0]?.id || '')
    setMinStock(draft.minStock)
    setOrderQty(draft.orderQty)
    setEnabled(draft.enabled)
    setScope(draft.scope!)
    setOrderMode(draft.orderMode!)
    setConsiderPending(draft.considerPending ?? false)
    setTargetStock(null)
    setCoverDays(null)
    setDemandFactor(null)
    setPreviewLines(null)
  }

  function handleSaveRule(): void {
    const rule = buildRuleFromForm()
    if (!rule) return
    runDomainAction((current: SimulationState) => setAutomationRule(current, rule))
  }

  function handleRunOnce(): void {
    const rule = buildRuleFromForm()
    if (!rule) return
    runDomainAction((current: SimulationState) => {
      const withRule = setAutomationRule(current, { ...rule, enabled: true })
      return runAutomation(withRule, {
        at: new Date().toISOString(),
        idFactory: createOperationId,
        onlyRuleIds: [editingRuleId],
      })
    })
    setEnabled(true)
  }

  function handleDryPreview(): void {
    const rule = buildRuleFromForm()
    if (!rule) return
    const withRule = setAutomationRule(state, { ...rule, enabled: true })
    setPreviewLines(
      previewAutomation(withRule, {
        onlyRuleIds: [editingRuleId],
      }),
    )
  }

  function handleAddRule(): void {
    if (atSlotLimit) return
    loadDraftRule(createAutomationRuleId())
  }

  function handleDeleteRule(ruleId: string): void {
    const remaining = state.automationRules.filter((rule) => rule.id !== ruleId)
    runDomainAction((current: SimulationState) => removeAutomationRule(current, ruleId))

    if (ruleId !== editingRuleId) return

    if (remaining[0]) {
      loadRuleIntoForm(remaining[0])
      return
    }
    loadDraftRule(createAutomationRuleId())
  }

  const threshold = minStock != null ? formatInteger(minStock) : '—'
  const orderAmount = orderQty != null ? formatInteger(orderQty) : '—'
  const editorDisabled = !hasCore

  return {
    hasCore,
    maxRuleSlots,
    atSlotLimit,
    editingRuleId,
    editingRule,
    isPersisted,
    productId,
    setProductId,
    minStock,
    setMinStock,
    orderQty,
    setOrderQty,
    enabled,
    setEnabled,
    scope,
    setScope,
    orderMode,
    setOrderMode,
    considerPending,
    setConsiderPending,
    targetStock,
    setTargetStock,
    coverDays,
    setCoverDays,
    demandFactor,
    setDemandFactor,
    previewLines,
    productName,
    scopeOptions,
    orderModeOptions,
    threshold,
    orderAmount,
    editorDisabled,
    loadRuleIntoForm,
    loadDraftRule,
    handleSaveRule,
    handleRunOnce,
    handleDryPreview,
    handleAddRule,
    handleDeleteRule,
  }
}

export type AutomationRuleFormController = ReturnType<typeof useAutomationRuleForm>
