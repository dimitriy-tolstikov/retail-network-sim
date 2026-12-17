import { Typography } from 'antd'
import type { CSSProperties } from 'react'
import { formatMoney, type SimulationState } from '@/domain'

export interface StageSchemeDiagramProps {
  state: SimulationState
}

export function StageSchemeDiagram({ state }: StageSchemeDiagramProps) {
  const productNames = state.catalog.map((product) => product.name).join(', ')

  if (state.stage === 'network') {
    return (
      <div aria-label="Схема сети" style={diagramStyle}>
        <Typography.Text strong>Сеть магазинов</Typography.Text>
        <svg viewBox="0 0 520 180" width="100%" height="180" role="img" aria-hidden>
          {state.stores.map((store, index) => {
            const x = 40 + index * 240
            const stockTotal = store.stock.reduce((sum, item) => sum + item.quantity, 0)
            return (
              <g key={store.id}>
                <rect
                  x={x}
                  y={30}
                  width={200}
                  height={120}
                  rx={8}
                  fill="#ecfdf5"
                  stroke="#0f766e"
                />
                <text x={x + 100} y={60} textAnchor="middle" fontSize="14" fill="#134e4a">
                  {store.name}
                </text>
                <text x={x + 100} y={90} textAnchor="middle" fontSize="12" fill="#334155">
                  Касса: {formatMoney(store.cashCents)}
                </text>
                <text x={x + 100} y={115} textAnchor="middle" fontSize="12" fill="#334155">
                  Остаток: {stockTotal} шт.
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    )
  }

  const registers = state.stage === 'shop' ? 2 : 1

  return (
    <div aria-label="Схема сети" style={diagramStyle}>
      <Typography.Text strong>
        {state.stage === 'shop' ? 'Магазин' : 'Ларёк'}:{' '}
        {registers === 1 ? '1 касса + 1 склад' : `${registers} кассы + 1 склад`}
      </Typography.Text>
      <svg viewBox="0 0 480 200" width="100%" height="200" role="img" aria-hidden>
        {Array.from({ length: registers }, (_, index) => {
          const x = registers === 1 ? 160 : 40 + index * 220
          return (
            <g key={`register-${index}`}>
              <rect x={x} y={20} width={140} height={60} rx={6} fill="#ccfbf1" stroke="#0f766e" />
              <text x={x + 70} y={55} textAnchor="middle" fontSize="13" fill="#134e4a">
                Касса {index + 1}
              </text>
            </g>
          )
        })}
        <rect x={120} y={110} width={240} height={70} rx={6} fill="#f0fdfa" stroke="#0f766e" />
        <text x={240} y={140} textAnchor="middle" fontSize="13" fill="#134e4a">
          Склад
        </text>
        <text x={240} y={162} textAnchor="middle" fontSize="11" fill="#475569">
          {productNames || 'Нет товаров'}
        </text>
      </svg>
    </div>
  )
}

const diagramStyle: CSSProperties = {
  border: '1px solid #99f6e4',
  borderRadius: 8,
  padding: 16,
  background: '#f8fffd',
}
