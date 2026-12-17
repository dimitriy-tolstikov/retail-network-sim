import { Button, Card, Space, Tag, Tooltip, Typography } from 'antd'
import { useMemo } from 'react'
import {
  AUTOMATION_UNLOCKS,
  getUnlockDef,
  listUnlockStatuses,
  type AutomationUnlockId,
} from '@/domain/automationUnlockCatalog'
import { buyAutomationUnlock } from '@/domain/automationUnlocks'
import { formatMoney } from '@/domain/money'
import { createOperationId } from '@/ui/constants'
import type { ScreenProps } from '@/ui/screens/types'

type TierKey = 'stall' | 'shop'

const TIER_LABELS: Record<TierKey, string> = {
  stall: 'Уровень I · ларёк',
  shop: 'Уровень II · магазин и сеть',
}

function tierForUnlock(id: AutomationUnlockId): TierKey {
  const def = getUnlockDef(id)
  if (!def) return 'stall'
  return def.minStage === 'stall' ? 'stall' : 'shop'
}

function dependencyDepth(
  id: AutomationUnlockId,
  cache = new Map<AutomationUnlockId, number>(),
): number {
  const cached = cache.get(id)
  if (cached !== undefined) return cached

  const def = getUnlockDef(id)
  if (!def || def.requires.length === 0) {
    cache.set(id, 0)
    return 0
  }

  const depth = 1 + Math.max(...def.requires.map((req) => dependencyDepth(req, cache)))
  cache.set(id, depth)
  return depth
}

function UnlockNodeCard({
  runDomainAction,
  status,
}: {
  runDomainAction: ScreenProps['runDomainAction']
  status: ReturnType<typeof listUnlockStatuses>[number]
}) {
  const { id, title, granted, canPurchase, costCents, blockedReason } = status

  let statusTag: React.ReactNode
  if (granted) {
    statusTag = <Tag color="success">Куплено</Tag>
  } else if (canPurchase) {
    statusTag = <Tag color="processing">Доступно</Tag>
  } else {
    statusTag = (
      <Tooltip title={blockedReason ?? 'Модуль пока недоступен'}>
        <Tag>Заблокировано</Tag>
      </Tooltip>
    )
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
    <Card size="small" styles={{ body: { padding: 12 } }}>
      <Space orientation="vertical" size={8} style={{ width: '100%' }}>
        <Space wrap align="start" style={{ width: '100%', justifyContent: 'space-between' }}>
          <Typography.Text strong>{title}</Typography.Text>
          {statusTag}
        </Space>
        <Typography.Text type="secondary">{priceLabel}</Typography.Text>
        {!granted && blockedReason ? (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {blockedReason}
          </Typography.Text>
        ) : null}
        {canPurchase ? (
          <Button
            type="primary"
            size="small"
            onClick={handleBuy}
            aria-label={`Купить ${title.toLowerCase()}`}
          >
            Купить
          </Button>
        ) : null}
      </Space>
    </Card>
  )
}

export type AutomationUpgradeTreeProps = Pick<ScreenProps, 'state' | 'runDomainAction'>

export function AutomationUpgradeTree({ state, runDomainAction }: AutomationUpgradeTreeProps) {
  const statuses = useMemo(() => listUnlockStatuses(state), [state])
  const statusById = useMemo(() => new Map(statuses.map((item) => [item.id, item])), [statuses])

  const purchasableIds = useMemo(
    () => AUTOMATION_UNLOCKS.filter((def) => def.purchasable).map((def) => def.id),
    [],
  )

  const tiers = useMemo(() => {
    const grouped: Record<TierKey, AutomationUnlockId[]> = { stall: [], shop: [] }
    for (const id of purchasableIds) {
      grouped[tierForUnlock(id)].push(id)
    }
    for (const key of Object.keys(grouped) as TierKey[]) {
      grouped[key].sort((a, b) => {
        const depthDiff = dependencyDepth(a) - dependencyDepth(b)
        if (depthDiff !== 0) return depthDiff
        return (getUnlockDef(a)?.title ?? a).localeCompare(getUnlockDef(b)?.title ?? '', 'ru')
      })
    }
    return grouped
  }, [purchasableIds])

  return (
    <Card title="Дерево улучшений автоматизации" size="small">
      <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
        Покупайте модули за счёт кассы компании. Сначала откройте модуль автозаказа, затем
        расширяйте правила по веткам.
      </Typography.Paragraph>

      <div aria-label="Дерево улучшений автоматизации">
        {(Object.keys(tiers) as TierKey[]).map((tierKey) => (
          <section key={tierKey} style={{ marginBottom: 24 }}>
            <Typography.Title level={5} style={{ marginTop: 0 }}>
              {TIER_LABELS[tierKey]}
            </Typography.Title>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                gap: 12,
                alignItems: 'start',
              }}
            >
              {tiers[tierKey].map((id) => {
                const status = statusById.get(id)
                if (!status) return null
                const depth = dependencyDepth(id)
                const def = getUnlockDef(id)
                const parentId = def?.requires[def.requires.length - 1]

                return (
                  <div
                    key={id}
                    data-unlock-id={id}
                    style={{
                      marginLeft: depth * 16,
                      paddingLeft: depth > 0 ? 12 : 0,
                      borderLeft:
                        depth > 0 ? '2px solid var(--ant-color-border-secondary)' : undefined,
                      position: 'relative',
                    }}
                    title={
                      parentId ? `Требует: ${getUnlockDef(parentId)?.title ?? parentId}` : undefined
                    }
                  >
                    <UnlockNodeCard runDomainAction={runDomainAction} status={status} />
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </Card>
  )
}
