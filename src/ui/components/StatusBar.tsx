import { Card, Col, Row, Statistic, Tag } from 'antd'
import {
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
    <Row gutter={[16, 16]}>
      <Col xs={12} sm={6}>
        <Card size="small">
          <Statistic title="Этап" value={getStageLabel(state.stage)} />
          <div style={{ marginTop: 8 }}>
            <StageTransitionIndicator state={state} />
          </div>
        </Card>
      </Col>
      <Col xs={12} sm={6}>
        <Card size="small">
          <Statistic
            title="День"
            valueRender={() => (
              <span>
                <span aria-label="День симуляции">{state.day}</span>
                <span
                  aria-label="День недели"
                  style={{
                    display: 'block',
                    fontSize: 14,
                    fontWeight: 400,
                    color: 'rgba(0,0,0,0.45)',
                  }}
                >
                  {getWeekdayLabel(state.day)}
                </span>
              </span>
            )}
          />
        </Card>
      </Col>
      <Col xs={12} sm={6}>
        <Card size="small">
          <Statistic
            title="Касса магазина"
            valueRender={() => <span aria-label="Касса магазина">{formatMoney(storeCash)}</span>}
          />
        </Card>
      </Col>
      <Col xs={12} sm={6}>
        <Card size="small">
          <Statistic
            title="Средства владельца"
            valueRender={() => (
              <span aria-label="Средства владельца">{formatMoney(state.ownerCashCents)}</span>
            )}
          />
        </Card>
      </Col>
    </Row>
  )
}
