import { Alert, Button, Card, Col, List, Row, Space, Tag, Typography } from 'antd'
import { useMemo, useState } from 'react'
import {
  buyCashRegister,
  buyStorePlacement,
  CASH_REGISTER_COST_CENTS,
  GREENFIELD_STORE_COST_CENTS,
  evaluateStageProgress,
  formatMoney,
  getRequirementsToReach,
  getStageLabel,
  STAGE_ORDER,
  STAGE_UNLOCKS,
  upgradeStage,
  type BusinessStage,
  type SimulationState,
  type StorePlacement,
} from '@/domain'
import { StorePlacementModal } from '@/ui/components/StorePlacementModal'
import { createOperationId } from '@/ui/constants'
import type { ScreenProps } from './types'

function stageRank(stage: BusinessStage): number {
  return STAGE_ORDER.indexOf(stage)
}

export function StagesScreen({ state, runDomainAction }: ScreenProps) {
  const progress = useMemo(() => evaluateStageProgress(state), [state])
  const currentRank = stageRank(progress.current)
  const [placementOpen, setPlacementOpen] = useState(false)

  function handlePlacementConfirm(placement: StorePlacement): void {
    // Step 1: buy the plot only. The stage fee is paid separately afterwards.
    runDomainAction((current: SimulationState) =>
      buyStorePlacement(current, {
        placement,
        at: new Date().toISOString(),
        operationId: createOperationId(),
      }),
    )
    setPlacementOpen(false)
  }

  function handleUpgrade(): void {
    // Step 2: pay the stage fee; the already-bought plot is spent by upgradeStage.
    runDomainAction((current: SimulationState) =>
      upgradeStage(current, {
        at: new Date().toISOString(),
        operationId: createOperationId(),
      }),
    )
  }

  function handleBuyRegister(): void {
    runDomainAction((current: SimulationState) =>
      buyCashRegister(current, {
        at: new Date().toISOString(),
        operationId: createOperationId(),
      }),
    )
  }

  const upgradePurpose =
    state.stage === 'stall'
      ? { kind: 'buy-placement' as const, fromStage: 'stall' as const }
      : { kind: 'buy-placement' as const, fromStage: 'shop' as const }
  const placementNeeded = (progress.placementCostCents ?? 0) > 0
  const boughtPlacement =
    progress.next && state.purchasedPlacement?.forStage === progress.next
      ? state.purchasedPlacement
      : null

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Текущий этап: <strong>{getStageLabel(progress.current)}</strong>
        {progress.next ? (
          <>
            {' '}
            → ближайший следующий: <strong>{getStageLabel(progress.next)}</strong>
            {progress.upgradeCostCents != null ? (
              <> (стоимость {formatMoney(progress.upgradeCostCents)})</>
            ) : null}
          </>
        ) : (
          '. Это максимальный этап.'
        )}{' '}
        Касс установлено: {state.cashRegisters}.
      </Typography.Paragraph>

      {progress.next ? (
        <Alert
          type="info"
          showIcon
          title={`Переход на этап «${getStageLabel(progress.next)}» — в два шага`}
          description={
            <Space orientation="vertical" size={2}>
              <span>
                1. Площадка:{' '}
                {boughtPlacement
                  ? `куплена за ${formatMoney(boughtPlacement.costCents)} на дне ${boughtPlacement.purchasedOnDay} — клетка (${boughtPlacement.position.x}, ${boughtPlacement.position.y})`
                  : placementNeeded
                    ? `ещё не куплена, от ${formatMoney(GREENFIELD_STORE_COST_CENTS)} (точная цена — на карте, выкуп конкурента дороже)`
                    : 'не нужна — вторая точка уже есть'}
              </span>
              <span>
                2. Сам переход этапа:{' '}
                {progress.upgradeCostCents != null ? formatMoney(progress.upgradeCostCents) : '—'}{' '}
                (оплачивается отдельно, после покупки площадки; сейчас к оплате с учётом шага 1:{' '}
                {progress.totalCostCents != null ? formatMoney(progress.totalCostCents) : '—'})
              </span>
              <span>
                Аренда: сейчас {formatMoney(progress.currentDailyRentCents)}/день за точку → после
                перехода{' '}
                {progress.nextDailyRentCents != null
                  ? formatMoney(progress.nextDailyRentCents)
                  : '—'}
                /день за точку
                {progress.nextDailyRentCents != null &&
                progress.nextDailyRentCents > progress.currentDailyRentCents
                  ? ` (+${formatMoney(progress.nextDailyRentCents - progress.currentDailyRentCents)}/день — держите запас на кассе)`
                  : ''}
                .
              </span>
            </Space>
          }
        />
      ) : null}

      {state.stage !== 'stall' ? (
        <Card title="Оборудование" size="small">
          <Space wrap>
            <Typography.Text>
              Новая касса — {formatMoney(CASH_REGISTER_COST_CENTS)} (+25% к спросу).
            </Typography.Text>
            <Button onClick={handleBuyRegister}>Купить кассу</Button>
          </Space>
        </Card>
      ) : (
        <Card title="Оборудование" size="small">
          <Typography.Text type="secondary">
            Оборудование откроется после перехода на этап «Магазин».
          </Typography.Text>
        </Card>
      )}

      <Row gutter={[16, 16]}>
        {STAGE_ORDER.map((stage) => {
          const rank = stageRank(stage)
          const isCurrent = stage === progress.current
          const isPast = rank < currentRank
          const isNext = stage === progress.next
          const requirements = getRequirementsToReach(stage)
          const requirementStatuses = isNext
            ? progress.requirements
            : requirements.map((req) => ({
                ...req,
                met: isPast || isCurrent,
              }))

          return (
            <Col key={stage} xs={24} md={8}>
              <Card
                size="small"
                title={getStageLabel(stage)}
                aria-label={getStageLabel(stage)}
                role="region"
                extra={
                  isCurrent ? (
                    <Tag color="green">текущий</Tag>
                  ) : isPast ? (
                    <Tag color="default">пройден</Tag>
                  ) : isNext ? (
                    <Tag color={progress.canUpgrade ? 'success' : 'processing'}>
                      {progress.canUpgrade ? 'готов' : 'следующий'}
                    </Tag>
                  ) : (
                    <Tag>закрыт</Tag>
                  )
                }
                styles={{ body: { minHeight: 280 } }}
              >
                <Typography.Text type="secondary">Плюшки</Typography.Text>
                <Typography.Paragraph style={{ marginTop: 4 }}>
                  {STAGE_UNLOCKS[stage]}
                </Typography.Paragraph>

                <Typography.Text type="secondary">Требования</Typography.Text>
                {requirementStatuses.length === 0 ? (
                  <Typography.Paragraph style={{ marginTop: 4 }}>
                    Стартовый этап — требований нет.
                  </Typography.Paragraph>
                ) : (
                  <List
                    size="small"
                    style={{ marginTop: 4 }}
                    dataSource={requirementStatuses}
                    renderItem={(req) => (
                      <List.Item style={{ paddingInline: 0 }}>
                        <Space align="start">
                          <Tag color={req.met ? 'success' : 'default'}>
                            {req.met ? 'выполнено' : 'не выполнено'}
                          </Tag>
                          <span>{req.label}</span>
                        </Space>
                      </List.Item>
                    )}
                  />
                )}

                {isNext ? (
                  <Space orientation="vertical" style={{ width: '100%', marginTop: 16 }}>
                    {placementNeeded ? (
                      <Button
                        block
                        disabled={!progress.canBuyPlacement}
                        onClick={() => setPlacementOpen(true)}
                      >
                        1. Купить площадку
                      </Button>
                    ) : null}
                    <Button
                      type="primary"
                      block
                      disabled={!progress.canUpgrade}
                      onClick={handleUpgrade}
                    >
                      2. Оплатить переход этапа
                      {progress.upgradeCostCents != null
                        ? ` (${formatMoney(progress.upgradeCostCents)})`
                        : ''}
                    </Button>
                  </Space>
                ) : null}
              </Card>
            </Col>
          )
        })}
      </Row>

      <StorePlacementModal
        open={placementOpen}
        onCancel={() => setPlacementOpen(false)}
        state={state}
        purpose={upgradePurpose}
        onConfirm={handlePlacementConfirm}
      />
    </Space>
  )
}
