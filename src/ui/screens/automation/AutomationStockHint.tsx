import { Typography } from 'antd'
import { useMemo } from 'react'
import { formatInteger, getStoreStockQuantity, type SimulationState } from '@/domain'
import type { AutomationRuleFormController } from './useAutomationRuleForm'

interface AutomationStockHintProps {
  state: SimulationState
  form: AutomationRuleFormController
}

export function AutomationStockHint({ state, form }: AutomationStockHintProps) {
  const { productId, scope, productName, minStock } = form

  const stockByStore = useMemo(() => {
    if (!productId || scope !== 'single') return []
    return state.stores.map((store) => ({
      storeId: store.id,
      name: store.name,
      quantity: getStoreStockQuantity(store, productId),
    }))
  }, [productId, scope, state.stores])

  if (stockByStore.length === 0) return null

  return (
    <Typography.Paragraph style={{ marginBottom: 0 }}>
      <Typography.Text type="secondary">Сейчас на складах «{productName}»: </Typography.Text>
      {stockByStore.map((item, index) => (
        <span key={item.storeId}>
          {index > 0 ? '; ' : null}
          {item.name} — {formatInteger(item.quantity)} шт.
          {item.quantity < (minStock ?? 0) ? (
            <Typography.Text type="warning"> (ниже порога)</Typography.Text>
          ) : null}
        </span>
      ))}
    </Typography.Paragraph>
  )
}
