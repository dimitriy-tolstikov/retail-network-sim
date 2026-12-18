import { Alert, Button, Space, Tag, Tooltip, Typography } from 'antd'
import { useMemo } from 'react'
import { listUnlockStatuses } from '@/domain/automationUnlockCatalog'
import { buyAutomationUnlock } from '@/domain/automationUnlocks'
import { formatMoney } from '@/domain/money'
import { createOperationId } from '@/ui/constants'
import type { ScreenProps } from '@/ui/screens/types'
import {
  buildUpgradeEdgePaths,
  layoutPurchasableUnlockGraph,
  UPGRADE_ARROW_LENGTH,
  UPGRADE_WIRE_CORRIDOR,
} from './automationUpgradeGraphLayout'

function UnlockNodeCard({
  runDomainAction,
  status,
}: {
  runDomainAction: ScreenProps['runDomainAction']
  status: ReturnType<typeof listUnlockStatuses>[number]
}) {
  const { id, title, granted, canPurchase, costCents } = status

  let statusTag: React.ReactNode
  if (granted) {
    statusTag = (
      <Tag color="success" style={{ margin: 0 }}>
        Куплено
      </Tag>
    )
  } else if (canPurchase) {
    statusTag = (
      <Tag color="processing" style={{ margin: 0 }}>
        Доступно
      </Tag>
    )
  } else {
    statusTag = <Tag style={{ margin: 0 }}>Закрыто</Tag>
  }

  function handleBuy(): void {
    runDomainAction((current) =>
      buyAutomationUnlock(current, id, {
        at: new Date().toISOString(),
        operationId: createOperationId(),
      }),
    )
  }

  const priceLabel =
    costCents > 0 ? formatMoney(costCents) : granted ? 'В комплекте' : formatMoney(0)

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateRows: canPurchase ? 'auto auto auto auto' : 'auto auto auto',
        gap: 6,
        height: '100%',
        boxSizing: 'border-box',
        padding: '8px 10px',
        borderRadius: 8,
        border: `1px solid ${
          granted
            ? 'var(--ant-color-success-border)'
            : canPurchase
              ? 'var(--ant-color-primary-border)'
              : 'var(--ant-color-border-secondary)'
        }`,
        background: granted
          ? 'var(--ant-color-success-bg)'
          : canPurchase
            ? 'var(--ant-color-bg-container)'
            : 'var(--ant-color-fill-tertiary)',
        overflow: 'hidden',
      }}
    >
      <Typography.Text
        strong
        title={title}
        style={{
          fontSize: 12,
          lineHeight: 1.3,
          margin: 0,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          color: granted || canPurchase ? undefined : 'var(--ant-color-text-tertiary)',
        }}
      >
        {title}
      </Typography.Text>

      <div style={{ lineHeight: 1 }}>{statusTag}</div>

      <Typography.Text
        strong
        title={priceLabel}
        style={{
          margin: 0,
          fontSize: 12,
          lineHeight: 1.35,
          wordBreak: 'break-word',
          color: granted ? 'var(--ant-color-text-secondary)' : 'var(--ant-color-text)',
        }}
      >
        {priceLabel}
      </Typography.Text>

      {canPurchase ? (
        <Button
          type="primary"
          size="small"
          block
          onClick={handleBuy}
          aria-label={`Купить ${title.toLowerCase()}`}
          style={{ fontSize: 12, paddingInline: 8, marginTop: 2 }}
        >
          Купить
        </Button>
      ) : null}
    </div>
  )
}

export type AutomationUpgradeTreeProps = Pick<ScreenProps, 'state' | 'runDomainAction'> & {
  showCoreHint?: boolean
}

export function AutomationUpgradeTree({
  state,
  runDomainAction,
  showCoreHint,
}: AutomationUpgradeTreeProps) {
  const statuses = useMemo(() => listUnlockStatuses(state), [state])
  const statusById = useMemo(() => new Map(statuses.map((item) => [item.id, item])), [statuses])
  const graph = useMemo(() => layoutPurchasableUnlockGraph(), [])
  const edgePaths = useMemo(() => buildUpgradeEdgePaths(graph), [graph])

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      {showCoreHint ? (
        <Alert
          type="info"
          showIcon
          title="Купите 1С: Автоматизация"
          description="Базовый модуль даёт 3 правила автозаказа. После покупки откроется вкладка «Правила автоматики»."
        />
      ) : null}
      <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
        Дерево читается сверху вниз: сначала «1С: Автоматизация», ниже слева — память сервера (лимит
        правил), справа — логика заказов. Линии показывают порядок покупки.
      </Typography.Paragraph>

      <div
        aria-label="Дерево улучшений автоматизации"
        style={{
          overflowX: 'auto',
          overflowY: 'auto',
          maxWidth: '100%',
          maxHeight: 'min(72vh, 920px)',
          border: '1px solid var(--ant-color-border-secondary)',
          borderRadius: 8,
          background: 'var(--ant-color-fill-quaternary)',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: graph.width,
            height: graph.height,
            minWidth: graph.width,
            margin: '0 auto',
          }}
        >
          <svg
            width={graph.width}
            height={graph.height}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            role="img"
            aria-label="Связи между улучшениями"
          >
            {graph.corridorDividerYs.map((y) => (
              <line
                key={y}
                x1={12}
                y1={y - UPGRADE_WIRE_CORRIDOR / 2}
                x2={graph.width - 12}
                y2={y - UPGRADE_WIRE_CORRIDOR / 2}
                stroke="var(--ant-color-border-secondary)"
                strokeDasharray="5 8"
                opacity={0.55}
              />
            ))}
            {graph.edges.map((edge, index) => (
              <path
                key={`${edge.from}->${edge.to}`}
                d={edgePaths[index]}
                fill="none"
                stroke="var(--ant-color-text-quaternary)"
                strokeWidth={1.5}
                markerEnd="url(#upgrade-arrow)"
              />
            ))}
            <defs>
              <marker
                id="upgrade-arrow"
                markerUnits="userSpaceOnUse"
                markerWidth={UPGRADE_ARROW_LENGTH}
                markerHeight={UPGRADE_ARROW_LENGTH}
                refX={UPGRADE_ARROW_LENGTH}
                refY={UPGRADE_ARROW_LENGTH / 2}
                orient="auto"
                overflow="visible"
              >
                <path
                  d={`M0,0 L${UPGRADE_ARROW_LENGTH},${UPGRADE_ARROW_LENGTH / 2} L0,${UPGRADE_ARROW_LENGTH} Z`}
                  fill="var(--ant-color-text-quaternary)"
                />
              </marker>
            </defs>
          </svg>

          {graph.nodes.map((node) => {
            const status = statusById.get(node.id)
            if (!status) return null

            const tooltipTitle =
              !status.granted && status.blockedReason ? status.blockedReason : undefined

            const nodeEl = <UnlockNodeCard runDomainAction={runDomainAction} status={status} />

            return (
              <div
                key={node.id}
                data-unlock-id={node.id}
                style={{
                  position: 'absolute',
                  left: node.x,
                  top: node.y,
                  width: node.width,
                  height: node.height,
                }}
              >
                {tooltipTitle ? (
                  <Tooltip title={tooltipTitle} placement="bottom">
                    <div style={{ height: '100%' }}>{nodeEl}</div>
                  </Tooltip>
                ) : (
                  nodeEl
                )}
              </div>
            )
          })}
        </div>
      </div>
    </Space>
  )
}
