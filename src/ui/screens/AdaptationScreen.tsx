import { Button, Card, InputNumber, Popconfirm, Space, Table, Typography } from 'antd'
import { useMemo, useState } from 'react'
import {
  DEFAULT_ADAPTATION_ECONOMY,
  formatInteger,
  formatMoney,
  getDailyDemand,
  getPriceDemandFactor,
  getProductMarketPriceCents,
  grantDebugCompanyCash,
  resolveAdaptationEconomy,
  resetAdaptation,
  setAdaptationEconomy,
  setProductDemandParams,
  setProductMarketPrice,
  updateCatalogProduct,
  type SimulationState,
} from '@/domain'
import type { ScreenProps } from './types'

/** Days of sales history used to explain adaptation in the table (display only). */
const SALES_WINDOW_DAYS = 7

function centsToRubles(cents: number): number {
  return cents / 100
}

function rublesToCents(rubles: number | null): number | undefined {
  if (rubles === null || !Number.isFinite(rubles)) return undefined
  return Math.round(rubles * 100)
}

function formatAverage(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return String(rounded).replace('.', ',')
}

export function AdaptationScreen({ state, runDomainAction }: ScreenProps) {
  const [debugGrantRubles, setDebugGrantRubles] = useState<number | null>(100_000)
  const economy = useMemo(() => resolveAdaptationEconomy(state.adaptation), [state.adaptation])

  const rows = useMemo(() => {
    return state.catalog.map((product) => {
      const history = state.salesRolling[product.id] ?? []
      const window = history.slice(-SALES_WINDOW_DAYS)
      const soldInWindow = window.reduce((sum, quantity) => sum + quantity, 0)
      return {
        key: product.id,
        productId: product.id,
        name: product.name,
        baseline: state.adaptation.baselineDemand[product.id] ?? 0,
        multiplier: state.adaptation.demandMultipliers[product.id] ?? 1,
        dailyDemand: getDailyDemand(state, product.id),
        historyDays: history.length,
        windowDays: window.length,
        soldInWindow,
        averageInWindow: window.length > 0 ? soldInWindow / window.length : 0,
        costRubles: centsToRubles(product.costCents),
        marketRubles: centsToRubles(getProductMarketPriceCents(state, product.id)),
        priceRubles: centsToRubles(product.priceCents),
        priceFactor: getPriceDemandFactor(
          getProductMarketPriceCents(state, product.id),
          product.priceCents,
        ),
        marginPercent:
          product.priceCents > 0
            ? Math.round(((product.priceCents - product.costCents) / product.priceCents) * 100)
            : 0,
      }
    })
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
      dailyInflationRate: number
      targetMarginRate: number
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

  function patchMarketPrice(productId: string, marketPriceCents: number): void {
    runDomainAction((current) => setProductMarketPrice(current, productId, marketPriceCents))
  }

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Глобальные ставки меняют налоги, пошлины и темп перехода между этапами; правки влияют только
        на будущие операции. Рыночная цена — средняя у конкурентов; наш ценник влияет на спрос при
        симуляции дней. Сброс возвращает спрос и рыночные ориентиры к заводским значениям.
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
          <label>
            <Typography.Text type="secondary">Инфляция в день, %</Typography.Text>
            <InputNumber
              aria-label="Инфляция в день"
              min={0}
              max={1}
              step={0.001}
              style={{ width: 140, display: 'block', marginTop: 4 }}
              value={Math.round(economy.dailyInflationRate * 1_000_000) / 10_000}
              onChange={(value) =>
                patchEconomy({
                  dailyInflationRate: typeof value === 'number' ? value / 100 : 0,
                })
              }
            />
          </label>
          <label>
            <Typography.Text type="secondary">Рынок от себест., % маржи</Typography.Text>
            <InputNumber
              aria-label="Рыночная цена от себестоимости"
              min={0}
              max={85}
              step={1}
              style={{ width: 140, display: 'block', marginTop: 4 }}
              value={Math.round(economy.targetMarginRate * 1000) / 10}
              onChange={(value) =>
                patchEconomy({
                  targetMarginRate: typeof value === 'number' ? value / 100 : 0,
                })
              }
            />
          </label>
        </Space>
        <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
          Инфляция поднимает закупку, наш ценник и рыночный ориентир. Поле «Рынок от себест.»
          пересчитывает средние цены конкурентов по SKU; наш ценник на спрос не пересчитывается
          автоматически. Ниже 1× на «Стоимость этапов» — быстрее открыть магазин и сеть.
        </Typography.Paragraph>
      </Card>

      {import.meta.env.DEV ? (
        <Card title="Отладка: чит-коды" size="small">
          <Space wrap align="end">
            <label>
              <Typography.Text type="secondary">Начислить на кассу компании, ₽</Typography.Text>
              <InputNumber
                aria-label="Чит-код: сумма на кассу"
                min={0.01}
                step={1000}
                style={{ width: 200, display: 'block', marginTop: 4 }}
                value={debugGrantRubles}
                onChange={(value) => setDebugGrantRubles(typeof value === 'number' ? value : null)}
              />
            </label>
            <Button
              type="primary"
              onClick={() => {
                const cents = rublesToCents(debugGrantRubles)
                if (cents === undefined) return
                runDomainAction((current) => grantDebugCompanyCash(current, cents))
              }}
            >
              Начислить
            </Button>
          </Space>
          <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
            Только для отладки: текущая касса компании — {formatMoney(state.companyCashCents)}.
            Начисление не попадает в историю операций.
          </Typography.Paragraph>
        </Card>
      ) : null}

      <Card
        title="Параметры спроса и цен"
        size="small"
        extra={
          <Popconfirm
            title="Сбросить адаптацию?"
            description="База, множители и рыночные цены вернутся к заводским значениям."
            okText="Сбросить"
            cancelText="Отмена"
            onConfirm={handleReset}
          >
            <Button danger>Сбросить адаптацию</Button>
          </Popconfirm>
        }
      >
        <Table
          size="small"
          pagination={false}
          scroll={{ x: 1200 }}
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
                  precision={2}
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
              title: 'Продажи, окно',
              key: 'salesWindow',
              width: 150,
              render: (_: unknown, row) =>
                row.windowDays > 0
                  ? `${formatInteger(row.soldInWindow)} шт. · ${formatAverage(row.averageInWindow)}/день`
                  : 'нет истории',
            },
            {
              title: 'История',
              key: 'salesHistoryDays',
              width: 90,
              render: (_: unknown, row) => `${row.historyDays} дн.`,
            },
            {
              title: 'База → множ.',
              key: 'adaptationChain',
              width: 120,
              render: (_: unknown, row) =>
                `${formatInteger(row.baseline)} → ×${row.multiplier.toFixed(2)}`,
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
                  step={0.01}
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
              title: 'Рынок, ₽',
              dataIndex: 'marketRubles',
              key: 'market',
              width: 110,
              render: (value: number, row) => (
                <InputNumber
                  aria-label={`Рыночная цена ${row.name}`}
                  min={0.01}
                  step={0.01}
                  precision={2}
                  size="small"
                  value={value}
                  onChange={(next) => {
                    const cents = rublesToCents(next)
                    if (cents !== undefined) {
                      patchMarketPrice(row.productId, cents)
                    }
                  }}
                />
              ),
            },
            {
              title: 'Ценник, ₽',
              dataIndex: 'priceRubles',
              key: 'price',
              width: 110,
              render: (value: number, row) => (
                <InputNumber
                  aria-label={`Наш ценник ${row.name}`}
                  min={0.01}
                  step={0.01}
                  precision={2}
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
              title: 'Цена×',
              dataIndex: 'priceFactor',
              key: 'priceFactor',
              width: 72,
              render: (value: number) => value.toFixed(2),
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
        <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
          «Продажи, окно» берутся из дневной истории по SKU (последние {SALES_WINDOW_DAYS} дней,
          хранится до 30). После симуляции дня множитель подстраивается: продажи выше базы поднимают
          его, ниже — опускают (пределы 0,5–2). Итоговый спрос считает база × множитель × поправки
          цены и касс.
        </Typography.Paragraph>
      </Card>
    </Space>
  )
}
