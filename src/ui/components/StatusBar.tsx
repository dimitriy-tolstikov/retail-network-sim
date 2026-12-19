import type { ReactNode } from 'react'
import { DAILY_RENT_CENTS, formatMoney, getStageLabel, type SimulationState } from '@/domain'

export interface StatusBarProps {
  state: SimulationState
}

export function StatusBar({ state }: StatusBarProps) {
  const rentPerDay = formatMoney(DAILY_RENT_CENTS[state.stage])

  return (
    <div className="app-chrome-bar__metrics" aria-label="Ключевые показатели">
      <CompactMetric label="Этап">
        <span className="compact-metric__value-strong">{getStageLabel(state.stage)}</span>
      </CompactMetric>
      <CompactMetric label="День">
        <span className="compact-metric__value-strong" aria-label="День симуляции">
          {state.day}
        </span>
      </CompactMetric>
      <CompactMetric label="Компания">
        <span className="compact-metric__value-strong" aria-label="Деньги компании">
          {formatMoney(state.companyCashCents)}
        </span>
      </CompactMetric>
      <CompactMetric label="Владелец">
        <span className="compact-metric__value-strong" aria-label="Средства владельца">
          {formatMoney(state.ownerCashCents)}
        </span>
      </CompactMetric>
      <CompactMetric label="Аренда">
        <span className="compact-metric__value-strong">{rentPerDay}</span>
        <span className="compact-metric__suffix">/ день</span>
      </CompactMetric>
    </div>
  )
}

function CompactMetric({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="compact-metric">
      <span className="compact-metric__label">{label}</span>
      <span className="compact-metric__body">{children}</span>
    </div>
  )
}
