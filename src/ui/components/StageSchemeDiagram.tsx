import type { CSSProperties } from 'react'
import { getStoreTotalStockUnits } from '@/domain/inventory'
import { formatInteger } from '@/domain/formatInteger'
import { formatMoney } from '@/domain/money'
import type { SimulationState } from '@/domain/types'
import {
  INBOUND_X,
  RIGHT_X,
  stallWideLayout,
  WAREHOUSE_W,
  WAREHOUSE_X,
  WAREHOUSE_Y,
} from './stageSchemeLayout'

export interface StageSchemeDiagramProps {
  state: SimulationState
  activeStoreId?: string
}

export function StageSchemeDiagram({ state, activeStoreId }: StageSchemeDiagramProps) {
  const productNames = state.catalog.map((product) => product.name)
  const pendingCount = state.pendingOrders.length

  if (state.stage === 'network') {
    return (
      <div aria-label="Схема сети" className="scheme-root" style={diagramStyle}>
        <div style={metaStyle}>
          STAGE · network · {state.stores.length} точек · компания{' '}
          {formatMoney(state.companyCashCents)}
        </div>
        <div className="scheme-layout-wide" data-scheme-layout="wide">
          <NetworkWide state={state} activeStoreId={activeStoreId} />
        </div>
        <div className="scheme-layout-narrow" data-scheme-layout="narrow">
          <NetworkNarrow state={state} activeStoreId={activeStoreId} />
        </div>
      </div>
    )
  }

  const registers = state.stage === 'shop' ? 2 : 1
  const stageCode = state.stage === 'shop' ? 'shop' : 'stall'
  const title =
    state.stage === 'shop' ? `${registers} кассы + 1 склад` : `${registers} касса + 1 склад`
  const stageLabel = state.stage === 'shop' ? 'Магазин' : 'Ларёк'

  return (
    <div aria-label="Схема сети" className="scheme-root" style={diagramStyle}>
      <div style={metaRowStyle}>
        <strong style={{ fontSize: 13 }}>
          {stageLabel}: {title}
        </strong>
        <span style={metaStyle}>
          STAGE · {stageCode} · {registers} REG · 1 WH
        </span>
      </div>
      <div className="scheme-layout-wide" data-scheme-layout="wide">
        <StallWide
          registers={registers}
          productNames={productNames}
          pendingCount={pendingCount}
          companyCashCents={state.companyCashCents}
          ownerCashCents={state.ownerCashCents}
        />
      </div>
      <div className="scheme-layout-narrow" data-scheme-layout="narrow">
        <StallNarrow
          registers={registers}
          productNames={productNames}
          pendingCount={pendingCount}
          companyCashCents={state.companyCashCents}
          ownerCashCents={state.ownerCashCents}
        />
      </div>
    </div>
  )
}

function NetworkWide({ state, activeStoreId }: { state: SimulationState; activeStoreId?: string }) {
  return (
    <svg viewBox="0 0 520 180" width="100%" height="180" role="img" aria-hidden>
      <defs>
        <pattern id="grid-net-wide" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#cbd5e1" strokeWidth="0.5" />
        </pattern>
      </defs>
      <rect width="520" height="180" fill="#f8fbfb" />
      <rect width="520" height="180" fill="url(#grid-net-wide)" opacity="0.5" />
      {state.stores.map((store, index) => {
        const x = 40 + index * 240
        const stockTotal = getStoreTotalStockUnits(store)
        const highlighted = store.id === activeStoreId
        return (
          <g key={store.id}>
            <rect
              x={x}
              y={30}
              width={200}
              height={120}
              rx={10}
              fill={highlighted ? '#f0fdf9' : '#ffffff'}
              stroke={highlighted ? '#0f766e' : '#334155'}
              strokeWidth={highlighted ? 2.5 : 1.5}
            />
            <rect x={x} y={30} width={200} height={32} rx={10} fill="#334155" />
            <rect x={x} y={50} width={200} height={12} fill="#334155" />
            <text x={x + 14} y={52} fontSize="11" fill="#e2e8f0" fontFamily="monospace">
              STORE-{index + 1}
            </text>
            <text x={x + 100} y={88} textAnchor="middle" fontSize="14" fill="#0f1c24">
              {store.name}
            </text>
            <text x={x + 100} y={118} textAnchor="middle" fontSize="12" fill="#475569">
              Остаток: {formatInteger(stockTotal)} шт.
            </text>
            {highlighted ? (
              <text x={x + 100} y={140} textAnchor="middle" fontSize="11" fill="#0f766e">
                выбрана
              </text>
            ) : null}
          </g>
        )
      })}
    </svg>
  )
}

function NetworkNarrow({
  state,
  activeStoreId,
}: {
  state: SimulationState
  activeStoreId?: string
}) {
  const height = Math.max(120, state.stores.length * 100 + 16)
  return (
    <svg viewBox={`0 0 320 ${height}`} width="100%" role="img" aria-hidden>
      {state.stores.map((store, index) => {
        const y = 8 + index * 100
        const stockTotal = getStoreTotalStockUnits(store)
        const highlighted = store.id === activeStoreId
        return (
          <g key={store.id} transform={`translate(12 ${y})`}>
            <rect
              width="296"
              height="88"
              rx={10}
              fill={highlighted ? '#f0fdf9' : '#fff'}
              stroke={highlighted ? '#0f766e' : '#334155'}
              strokeWidth={highlighted ? 2.5 : 1.5}
            />
            <rect width="296" height="28" rx={10} fill="#334155" />
            <rect y="16" width="296" height="12" fill="#334155" />
            <text x="12" y="18" fontSize="11" fill="#e2e8f0" fontFamily="monospace">
              STORE-{index + 1}
            </text>
            <text x="12" y="48" fontSize="14" fontWeight="600" fill="#0f1c24">
              {store.name}
            </text>
            <text x="12" y="70" fontSize="12" fill="#475569">
              Остаток: {formatInteger(stockTotal)} шт.{highlighted ? ' · выбрана' : ''}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function StallWide({
  registers,
  productNames,
  pendingCount,
  companyCashCents,
  ownerCashCents,
}: {
  registers: number
  productNames: string[]
  pendingCount: number
  companyCashCents: number
  ownerCashCents: number
}) {
  const layout = stallWideLayout(productNames.length)

  return (
    <svg viewBox="0 0 720 360" width="100%" style={{ maxHeight: 320 }} role="img" aria-hidden>
      <defs>
        <pattern id="scheme-grid-wide" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#cbd5e1" strokeWidth="0.6" />
        </pattern>
        <marker
          id="flow-arrow-wide"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 z" fill="#94a3b8" />
        </marker>
      </defs>
      <rect width="720" height="360" fill="#f8fbfb" />
      <rect width="720" height="360" fill="url(#scheme-grid-wide)" opacity="0.55" />

      <g transform={`translate(${INBOUND_X} ${layout.inboundY})`}>
        <SideCard code="IN" title="Поставки" detail={`в пути: ${formatInteger(pendingCount)}`} />
      </g>

      {Array.from({ length: registers }, (_, index) => {
        const x = registers === 1 ? 280 : 200 + index * 180
        return (
          <g key={`register-${index}`} transform={`translate(${x} 36)`}>
            <RegisterCard index={index} />
          </g>
        )
      })}

      <path
        d={registers === 1 ? 'M360 100 L360 140' : 'M290 100 L290 140 M470 100 L470 140'}
        stroke="#94a3b8"
        strokeWidth="2"
        fill="none"
        strokeDasharray="4 4"
        markerEnd="url(#flow-arrow-wide)"
      />
      <path d={layout.inboundPath} stroke="#94a3b8" strokeWidth="1.5" fill="none" opacity="0.75" />

      <g transform={`translate(${WAREHOUSE_X} ${WAREHOUSE_Y})`}>
        <WarehouseCard productNames={productNames} width={WAREHOUSE_W} />
      </g>

      <path d={layout.companyPath} stroke="#94a3b8" strokeWidth="1.5" fill="none" opacity="0.75" />
      <path d={layout.ownerPath} stroke="#94a3b8" strokeWidth="1.5" fill="none" opacity="0.75" />

      <g transform={`translate(${RIGHT_X} ${layout.companyY})`}>
        <SideCard code="CO" title="Компания" detail={formatMoney(companyCashCents)} />
      </g>
      <g transform={`translate(${RIGHT_X} ${layout.ownerY})`}>
        <SideCard code="OUT" title="Владелец" detail={formatMoney(ownerCashCents)} />
      </g>
    </svg>
  )
}

function StallNarrow({
  registers,
  productNames,
  pendingCount,
  companyCashCents,
  ownerCashCents,
}: {
  registers: number
  productNames: string[]
  pendingCount: number
  companyCashCents: number
  ownerCashCents: number
}) {
  const gap = 16
  const cardH = 72
  const registerH = 64
  const registerGap = 8
  const warehouseHeight = 44 + Math.ceil(Math.max(productNames.length, 1) / 2) * 36 + 28
  const registersBlock = registers * registerH + Math.max(0, registers - 1) * registerGap

  const inboundY = gap
  const registerY = inboundY + cardH + gap
  const warehouseY = registerY + registersBlock + gap
  const companyY = warehouseY + warehouseHeight + gap
  const ownerY = companyY + cardH + gap
  const height = ownerY + cardH + gap

  const registerYs = Array.from({ length: registers }, (_, index) => {
    return registerY + index * (registerH + registerGap)
  })

  return (
    <svg viewBox={`0 0 320 ${height}`} width="100%" role="img" aria-hidden>
      <defs>
        <pattern id="scheme-grid-narrow" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#cbd5e1" strokeWidth="0.6" />
        </pattern>
        <marker
          id="flow-arrow-narrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 z" fill="#94a3b8" />
        </marker>
      </defs>
      <rect width="320" height={height} fill="#f8fbfb" />
      <rect width="320" height={height} fill="url(#scheme-grid-narrow)" opacity="0.45" />

      <g transform={`translate(16 ${inboundY})`}>
        <SideCard
          code="IN"
          title="Поставки"
          detail={`в пути: ${formatInteger(pendingCount)}`}
          width={288}
        />
      </g>
      <path
        d={`M160 ${inboundY + cardH} L160 ${registerY}`}
        stroke="#94a3b8"
        strokeWidth="2"
        fill="none"
        strokeDasharray="4 4"
        markerEnd="url(#flow-arrow-narrow)"
      />

      {registerYs.map((y, index) => (
        <g key={`register-n-${index}`} transform={`translate(80 ${y})`}>
          <RegisterCard index={index} />
        </g>
      ))}

      <path
        d={`M160 ${registerY + registersBlock} L160 ${warehouseY}`}
        stroke="#94a3b8"
        strokeWidth="2"
        fill="none"
        strokeDasharray="4 4"
        markerEnd="url(#flow-arrow-narrow)"
      />

      <g transform={`translate(16 ${warehouseY})`}>
        <WarehouseCard productNames={productNames} width={288} columns={2} />
      </g>

      <path
        d={`M160 ${warehouseY + warehouseHeight} L160 ${companyY}`}
        stroke="#94a3b8"
        strokeWidth="2"
        fill="none"
        strokeDasharray="4 4"
        markerEnd="url(#flow-arrow-narrow)"
      />

      <g transform={`translate(16 ${companyY})`}>
        <SideCard code="CO" title="Компания" detail={formatMoney(companyCashCents)} width={288} />
      </g>

      <path
        d={`M160 ${companyY + cardH} L160 ${ownerY}`}
        stroke="#94a3b8"
        strokeWidth="2"
        fill="none"
        strokeDasharray="4 4"
        markerEnd="url(#flow-arrow-narrow)"
      />

      <g transform={`translate(16 ${ownerY})`}>
        <SideCard code="OUT" title="Владелец" detail={formatMoney(ownerCashCents)} width={288} />
      </g>
    </svg>
  )
}

function SideCard({
  code,
  title,
  detail,
  width = 130,
}: {
  code: string
  title: string
  detail: string
  width?: number
}) {
  return (
    <>
      <rect width={width} height="72" rx="8" fill="#fff" stroke="#cbd5e1" />
      <text x="12" y="22" fontSize="10" fill="#64748b" fontFamily="monospace">
        {code}
      </text>
      <text x="12" y="42" fontSize="13" fontWeight="600" fill="#0f1c24">
        {title}
      </text>
      <text x="12" y="60" fontSize="12" fill="#64748b">
        {detail}
      </text>
    </>
  )
}

function RegisterCard({ index }: { index: number }) {
  return (
    <>
      <rect width="160" height="64" rx="10" fill="#0f766e" stroke="#0b5f59" />
      <circle cx="16" cy="16" r="4" fill="#5eead4" />
      <text x="28" y="20" fontSize="10" fill="#ccfbf1" fontFamily="monospace">
        REG-0{index + 1}
      </text>
      <text x="14" y="44" fontSize="14" fontWeight="600" fill="#fff">
        Касса {index + 1}
      </text>
    </>
  )
}

function WarehouseCard({
  productNames,
  width,
  columns = 3,
}: {
  productNames: string[]
  width: number
  columns?: number
}) {
  const chipW = columns === 2 ? (width - 32 - 8) / 2 : 88
  const rows = Math.max(1, Math.ceil(Math.max(productNames.length, 1) / columns))
  const height = 44 + rows * 36 + 28

  return (
    <>
      <rect width={width} height={height} rx="12" fill="#fff" stroke="#334155" strokeWidth="1.5" />
      <rect x="0" y="0" width={width} height="34" rx="12" fill="#334155" />
      <rect x="0" y="18" width={width} height="16" fill="#334155" />
      <text x="14" y="22" fontSize="11" fill="#e2e8f0" fontFamily="monospace">
        WH-01 · СКЛАД
      </text>
      <text x={width - 56} y="22" fontSize="11" fill="#94a3b8" fontFamily="monospace">
        SKU {productNames.length}
      </text>
      {productNames.length === 0 ? (
        <text x={width / 2} y={70} textAnchor="middle" fontSize="13" fill="#64748b">
          Нет товаров
        </text>
      ) : (
        productNames.slice(0, columns * 3).map((name, index) => {
          const col = index % columns
          const row = Math.floor(index / columns)
          const x = 16 + col * (chipW + 8)
          const y = 52 + row * 36
          return (
            <g key={name}>
              <rect x={x} y={y} width={chipW} height="28" rx="6" fill="#f1f5f9" stroke="#cbd5e1" />
              <text x={x + chipW / 2} y={y + 18} textAnchor="middle" fontSize="12" fill="#0f1c24">
                {name}
              </text>
            </g>
          )
        })
      )}
      <text x="16" y={height - 12} fontSize="11" fill="#64748b" fontFamily="monospace">
        CAPACITY · NORMAL
      </text>
    </>
  )
}

const diagramStyle: CSSProperties = {
  border: '1px solid #d7e0e6',
  borderRadius: 10,
  padding: 12,
  background: '#f8fbfb',
}

const metaStyle: CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  fontSize: 11,
  color: '#64748b',
}

const metaRowStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'baseline',
  gap: 12,
  marginBottom: 8,
  flexWrap: 'wrap',
}
