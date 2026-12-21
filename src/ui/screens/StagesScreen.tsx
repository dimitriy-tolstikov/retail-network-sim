import { Button, Card, Col, List, Row, Space, Tag, Typography } from 'antd'
import { useMemo, useState } from 'react'
import {
  buyCashRegister,
  CASH_REGISTER_COST_CENTS,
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
    runDomainAction((current: SimulationState) => {
      const options = {
        at: new Date().toISOString(),
        operationId: createOperationId(),
        ...(current.stage === 'stall' ? { placement } : { networkStorePlacement: placement }),
      }
      return upgradeStage(current, options)
    })
    setPlacementOpen(false)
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
      ? { kind: 'stage-upgrade' as const, fromStage: 'stall' as const }
      : { kind: 'stage-upgrade' as const, fromStage: 'shop' as const }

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
                  <Button
                    type="primary"
                    block
                    disabled={!progress.canUpgrade}
                    onClick={() => setPlacementOpen(true)}
                    style={{ marginTop: 16 }}
                  >
                    Оплатить и активировать этап
                  </Button>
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
