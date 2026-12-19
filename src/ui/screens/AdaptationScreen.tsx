import { Button, Card, InputNumber, Space, Table, Typography } from 'antd'
import { useMemo } from 'react'
import {
  DEFAULT_ADAPTATION_ECONOMY,
  formatInteger,
  getDailyDemand,
  resolveAdaptationEconomy,
  resetAdaptation,
  setAdaptationEconomy,
  setProductDemandParams,
  updateCatalogProduct,
  type SimulationState,
} from '@/domain'
import type { ScreenProps } from './types'

function centsToRubles(cents: number): number {
  return cents / 100
}

function rublesToCents(rubles: number | null): number | undefined {
  if (rubles === null || !Number.isFinite(rubles)) return undefined
  return Math.round(rubles * 100)
}

export function AdaptationScreen({ state, runDomainAction }: ScreenProps) {
  const economy = useMemo(() => resolveAdaptationEconomy(state.adaptation), [state.adaptation])

  const rows = useMemo(() => {
    return state.catalog.map((product) => ({
      key: product.id,
      productId: product.id,
      name: product.name,
      baseline: state.adaptation.baselineDemand[product.id] ?? 0,
      multiplier: state.adaptation.demandMultipliers[product.id] ?? 1,
      dailyDemand: getDailyDemand(state, product.id),
      costRubles: centsToRubles(product.costCents),
      priceRubles: centsToRubles(product.priceCents),
      marginPercent: Math.round(
        ((product.priceCents - product.costCents) / product.priceCents) * 100,
      ),
    }))
  }, [state])

  function handleReset(): void {
    runDomainAction((current: SimulationState) => resetAdaptation(current))
  }

  function patchEconomy(
    patch: Partial<{
      salesTaxRate: number
      supplyDutyRate: number
      demandSensitivity: number
      stageProgressFactor: number
    }>,
  ): void {
    runDomainAction((current) => setAdaptationEconomy(current, patch))
  }

  function patchProductDemand(
    productId: string,
    params: { baselineDemand?: number; demandMultiplier?: number },
  ): void {
    runDomainAction((current) => setProductDemandParams(current, productId, params))
  }

  function patchProductPricing(
    productId: string,
    patch: { costCents?: number; priceCents?: number },
  ): void {
    runDomainAction((current) => updateCatalogProduct(current, productId, patch))
  }

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Глобальные ставки меняют налоги, пошлины и темп перехода между этапами; правки влияют только
        на будущие операции. Базовый спрос, множители и цены можно менять по SKU; сброс возвращает
        только спрос к заводским значениям.
      </Typography.Paragraph>

      <Card title="Ставки и прогресс по этапам" size="small">
        <Space wrap size="middle">
          <label>
            <Typography.Text type="secondary">НДС с продажи, %</Typography.Text>
            <InputNumber
              aria-label="НДС с продажи"
              min={0}
              max={50}
              step={1}
              style={{ width: 120, display: 'block', marginTop: 4 }}
              value={Math.round(economy.salesTaxRate * 1000) / 10}
              onChange={(value) =>
                patchEconomy({ salesTaxRate: typeof value === 'number' ? value / 100 : 0 })
              }
            />
          </label>
          <label>
            <Typography.Text type="secondary">Пошлина на закупку, %</Typography.Text>
            <InputNumber
              aria-label="Пошлина на закупку"
              min={0}
              max={50}
              step={1}
              style={{ width: 120, display: 'block', marginTop: 4 }}
              value={Math.round(economy.supplyDutyRate * 1000) / 10}
              onChange={(value) =>
                patchEconomy({ supplyDutyRate: typeof value === 'number' ? value / 100 : 0 })
              }
            />
          </label>
          <label>
            <Typography.Text type="secondary">Чувствительность адаптации</Typography.Text>
            <InputNumber
              aria-label="Чувствительность адаптации"
              min={0.25}
              max={3}
              step={0.05}
              style={{ width: 140, display: 'block', marginTop: 4 }}
              value={economy.demandSensitivity}
              onChange={(value) =>
                patchEconomy({
                  demandSensitivity:
                    typeof value === 'number'
                      ? value
                      : DEFAULT_ADAPTATION_ECONOMY.demandSensitivity,
                })
              }
            />
          </label>
          <label>
            <Typography.Text type="secondary">Стоимость этапов, ×</Typography.Text>
            <InputNumber
              aria-label="Множитель стоимости этапов"
              min={0.25}
              max={4}
              step={0.05}
              style={{ width: 140, display: 'block', marginTop: 4 }}
              value={economy.stageProgressFactor}
              onChange={(value) =>
                patchEconomy({
                  stageProgressFactor:
                    typeof value === 'number'
                      ? value
                      : DEFAULT_ADAPTATION_ECONOMY.stageProgressFactor,
                })
              }
            />
          </label>
        </Space>
        <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
          Ниже 1× на «Стоимость этапов» — быстрее открыть магазин и сеть; налоги и пошлины замедляют
          накопление кассы. Маржа в таблице — справочно по цене и себестоимости SKU.
        </Typography.Paragraph>
      </Card>

      <Card
        title="Параметры спроса и цен"
        size="small"
        extra={
          <Button danger onClick={handleReset}>
            Сбросить адаптацию
          </Button>
        }
      >
        <Table
          size="small"
          pagination={false}
          scroll={{ x: 900 }}
          dataSource={rows}
          columns={[
            { title: 'Товар', dataIndex: 'name', key: 'name', fixed: 'left', width: 120 },
            {
              title: 'База',
              dataIndex: 'baseline',
              key: 'baseline',
              width: 100,
              render: (value: number, row) => (
                <InputNumber
                  aria-label={`Базовый спрос ${row.name}`}
                  min={0}
                  max={999}
                  size="small"
                  value={value}
                  onChange={(next) =>
                    typeof next === 'number' &&
                    patchProductDemand(row.productId, { baselineDemand: next })
                  }
                />
              ),
            },
            {
              title: 'Множ.',
              dataIndex: 'multiplier',
              key: 'multiplier',
              width: 100,
              render: (value: number, row) => (
                <InputNumber
                  aria-label={`Множитель спроса ${row.name}`}
                  min={0.5}
                  max={2}
                  step={0.05}
                  size="small"
                  value={value}
                  onChange={(next) =>
                    typeof next === 'number' &&
                    patchProductDemand(row.productId, { demandMultiplier: next })
                  }
                />
              ),
            },
            {
              title: '/день',
              key: 'dailyDemand',
              width: 72,
              render: (_: unknown, row) => formatInteger(row.dailyDemand),
            },
            {
              title: 'Себест., ₽',
              dataIndex: 'costRubles',
              key: 'cost',
              width: 110,
              render: (value: number, row) => (
                <InputNumber
                  aria-label={`Себестоимость ${row.name}`}
                  min={0.01}
                  step={1}
                  size="small"
                  value={value}
                  onChange={(next) => {
                    const costCents = rublesToCents(next)
                    if (costCents !== undefined) {
                      patchProductPricing(row.productId, { costCents })
                    }
                  }}
                />
              ),
            },
            {
              title: 'Цена, ₽',
              dataIndex: 'priceRubles',
              key: 'price',
              width: 110,
              render: (value: number, row) => (
                <InputNumber
                  aria-label={`Цена ${row.name}`}
                  min={0.01}
                  step={1}
                  size="small"
                  value={value}
                  onChange={(next) => {
                    const priceCents = rublesToCents(next)
                    if (priceCents !== undefined) {
                      patchProductPricing(row.productId, { priceCents })
                    }
                  }}
                />
              ),
            },
            {
              title: 'Маржа',
              dataIndex: 'marginPercent',
              key: 'margin',
              width: 72,
              render: (value: number) => `${value}%`,
            },
          ]}
          components={{
            table: (props) => <table {...props} aria-label="Адаптация" />,
          }}
        />
      </Card>
    </Space>
  )
}
