import { Tag } from 'antd'
import type { ReactNode } from 'react'
import {
  DAILY_RENT_CENTS,
  evaluateStageProgress,
  formatMoney,
  getStageLabel,
  getWeekdayLabel,
  type SimulationState,
} from '@/domain'

export interface StatusBarProps {
  state: SimulationState
}

function StageTransitionIndicator({ state }: { state: SimulationState }) {
  const progress = evaluateStageProgress(state)

  if (!progress.next) {
    return (
      <Tag aria-label="Индикатор перехода этапа" style={{ marginInlineStart: 0 }}>
        максимальный этап
      </Tag>
    )
  }

  if (progress.canUpgrade) {
    return (
      <Tag color="success" aria-label="Индикатор перехода этапа" style={{ marginInlineStart: 0 }}>
        готов к переходу
      </Tag>
    )
  }

  const metCount = progress.requirements.filter((req) => req.met).length
  const total = progress.requirements.length

  return (
    <Tag color="processing" aria-label="Индикатор перехода этапа" style={{ marginInlineStart: 0 }}>
      подготовка {metCount}/{total}
    </Tag>
  )
}

export function StatusBar({ state }: StatusBarProps) {
  const store = state.stores[0]
  const storeCash = store?.cashCents ?? 0

  return (
    <div
      aria-label="Ключевые показатели"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 0,
        border: '1px solid #e8eef2',
        borderRadius: 8,
        background: '#f5f8fa',
        overflow: 'hidden',
      }}
    >
      <Metric label="Этап">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {getStageLabel(state.stage)}
          <StageTransitionIndicator state={state} />
        </span>
      </Metric>
      <Metric label="День">
        <span aria-label="День симуляции">{state.day}</span>
        <span
          aria-label="День недели"
          style={{ display: 'block', fontSize: 12, fontWeight: 400, color: '#64748b' }}
        >
          {getWeekdayLabel(state.day)}
        </span>
      </Metric>
      <Metric label="Касса">
        <span aria-label="Касса магазина">{formatMoney(storeCash)}</span>
      </Metric>
      <Metric label="Владелец">
        <span aria-label="Средства владельца">{formatMoney(state.ownerCashCents)}</span>
      </Metric>
      <Metric label="Аренда">
        <span>{formatMoney(DAILY_RENT_CENTS[state.stage])}</span>
        <span style={{ display: 'block', fontSize: 12, fontWeight: 400, color: '#64748b' }}>
          в день
        </span>
      </Metric>
    </div>
  )
}

function Metric({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      style={{
        flex: '1 1 120px',
        minWidth: 108,
        padding: '8px 14px',
        borderRight: '1px solid #e8eef2',
      }}
    >
      <div
        style={{
          fontSize: 10,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: '#64748b',
          fontWeight: 600,
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 13, fontWeight: 650, fontVariantNumeric: 'tabular-nums' }}>
        {children}
      </div>
    </div>
  )
}
