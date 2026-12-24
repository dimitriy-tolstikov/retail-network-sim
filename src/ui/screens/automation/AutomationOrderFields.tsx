import { Col, InputNumber, Row, Space, Switch, Typography } from 'antd'
import { hasAutomationUnlock, type SimulationState } from '@/domain'
import { groupedInputNumberProps, toInputNumberValue } from '@/ui/numberFormat'
import type { AutomationRuleFormController } from './useAutomationRuleForm'

interface AutomationOrderFieldsProps {
  state: SimulationState
  form: AutomationRuleFormController
}

export function AutomationOrderFields({ state, form }: AutomationOrderFieldsProps) {
  const {
    orderMode,
    minStock,
    setMinStock,
    orderQty,
    setOrderQty,
    targetStock,
    setTargetStock,
    coverDays,
    setCoverDays,
    demandFactor,
    setDemandFactor,
    considerPending,
    setConsiderPending,
  } = form

  return (
    <>
      <Row gutter={[24, 16]}>
        {(orderMode === 'fixed' || orderMode === 'fillTo') && (
          <Col xs={24} sm={12} md={10}>
            <Typography.Text strong>
              {orderMode === 'fillTo' ? 'Минимальный порог, шт.' : 'Порог остатка, шт.'}
            </Typography.Text>
            <Typography.Paragraph type="secondary" style={{ marginBottom: 8, fontSize: 13 }}>
              Заказ оформляется, когда остаток <strong>строго меньше</strong> этого числа.
            </Typography.Paragraph>
            <Space.Compact style={{ width: '100%', maxWidth: 200 }}>
              <InputNumber
                min={0}
                value={minStock}
                onChange={(value) => setMinStock(toInputNumberValue(value))}
                aria-label="Порог остатка, шт."
                style={{ width: '100%' }}
                {...groupedInputNumberProps}
              />
              <Space.Addon>шт.</Space.Addon>
            </Space.Compact>
          </Col>
        )}

        {orderMode === 'fixed' ? (
          <Col xs={24} sm={12} md={10}>
            <Typography.Text strong>Размер заказа, шт.</Typography.Text>
            <Typography.Paragraph type="secondary" style={{ marginBottom: 8, fontSize: 13 }}>
              Сколько единиц заказать в магазине, где сработало условие (к ожидающей поставке
              добавится это количество).
            </Typography.Paragraph>
            <Space.Compact style={{ width: '100%', maxWidth: 200 }}>
              <InputNumber
                min={1}
                value={orderQty}
                onChange={(value) => setOrderQty(toInputNumberValue(value))}
                aria-label="Размер заказа, шт."
                style={{ width: '100%' }}
                {...groupedInputNumberProps}
              />
              <Space.Addon>шт.</Space.Addon>
            </Space.Compact>
          </Col>
        ) : null}

        {orderMode === 'fillTo' && hasAutomationUnlock(state, 'act-fill-to') ? (
          <Col xs={24} sm={12} md={10}>
            <Typography.Text strong>Целевой остаток, шт.</Typography.Text>
            <Space.Compact style={{ width: '100%', maxWidth: 200 }}>
              <InputNumber
                min={1}
                value={targetStock}
                onChange={(value) => setTargetStock(toInputNumberValue(value))}
                aria-label="Целевой остаток, шт."
                style={{ width: '100%' }}
                {...groupedInputNumberProps}
              />
              <Space.Addon>шт.</Space.Addon>
            </Space.Compact>
          </Col>
        ) : null}

        {(orderMode === 'daysCover' || orderMode === 'statsAvg') &&
        hasAutomationUnlock(state, 'cond-days-cover') ? (
          <Col xs={24} sm={12} md={10}>
            <Typography.Text strong>Запас, дней</Typography.Text>
            <Space.Compact style={{ width: '100%', maxWidth: 200 }}>
              <InputNumber
                min={1}
                value={coverDays}
                onChange={(value) => setCoverDays(toInputNumberValue(value))}
                aria-label="Запас в днях"
                style={{ width: '100%' }}
                {...groupedInputNumberProps}
              />
              <Space.Addon>дн.</Space.Addon>
            </Space.Compact>
          </Col>
        ) : null}

        {orderMode === 'demandFactor' && hasAutomationUnlock(state, 'demand-analytics') ? (
          <Col xs={24} sm={12} md={10}>
            <Typography.Text strong>Множитель дневного спроса</Typography.Text>
            <InputNumber
              min={0.1}
              step={0.1}
              value={demandFactor}
              onChange={(value) => setDemandFactor(toInputNumberValue(value))}
              aria-label="Множитель спроса"
              style={{ width: '100%', maxWidth: 200 }}
              {...groupedInputNumberProps}
            />
          </Col>
        ) : null}
      </Row>

      {hasAutomationUnlock(state, 'cond-pending') ? (
        <Space>
          <Switch
            checked={considerPending}
            onChange={setConsiderPending}
            aria-label="Учитывать товар в пути"
          />
          <span>
            <Typography.Text>Учитывать товар в пути</Typography.Text>
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              К остатку добавляются оплаченные, но ещё не прибывшие поставки
            </Typography.Text>
          </span>
        </Space>
      ) : null}
    </>
  )
}
