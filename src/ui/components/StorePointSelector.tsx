import { Segmented, Typography } from 'antd'
import type { SimulationState } from '@/domain'

export interface StorePointSelectorProps {
  state: SimulationState
  value: string
  onChange: (storeId: string) => void
}

/** Prominent picker for which store point drives stock-focused views. */
export function StorePointSelector({ state, value, onChange }: StorePointSelectorProps) {
  if (state.stores.length === 0) {
    return null
  }

  const active = state.stores.some((store) => store.id === value)
    ? value
    : (state.stores[0]?.id ?? '')

  return (
    <div
      role="group"
      aria-label="Выбор точки сети"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 10,
        padding: '10px 12px',
        border: '1px solid #cfe0e8',
        borderRadius: 8,
        background: '#eef6f9',
      }}
    >
      <Typography.Text strong style={{ fontSize: 13 }}>
        Точка:
      </Typography.Text>
      <Segmented
        value={active}
        onChange={(next) => onChange(String(next))}
        options={state.stores.map((store) => ({
          value: store.id,
          label: store.name,
        }))}
      />
    </div>
  )
}
