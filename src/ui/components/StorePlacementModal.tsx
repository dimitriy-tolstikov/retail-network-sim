import { Alert, Button, Modal, Radio, Space, Typography } from 'antd'
import { useMemo, useState } from 'react'
import {
  formatMoney,
  getStorePlacementCostCents,
  NETWORK_EXTRA_STORE_COST_CENTS,
  type SimulationState,
  type StorePlacement,
} from '@/domain'
import { getCityMap } from '@/domain/cityMap'
import { CityMapDiagram } from '@/ui/components/CityMapDiagram'

export type StorePlacementModalPurpose =
  | { kind: 'stage-upgrade'; fromStage: 'stall' | 'shop' }
  | { kind: 'buy-placement'; fromStage: 'stall' | 'shop' }
  | { kind: 'network-open' }

export interface StorePlacementModalProps {
  open: boolean
  onCancel: () => void
  state: SimulationState
  purpose: StorePlacementModalPurpose
  onConfirm: (placement: StorePlacement) => void
}

function StorePlacementModalBody({
  state,
  purpose,
  onConfirm,
  onCancel,
}: Pick<StorePlacementModalProps, 'state' | 'purpose' | 'onConfirm' | 'onCancel'>) {
  const cityMap = getCityMap(state)
  const greenfieldOnly =
    (purpose.kind === 'stage-upgrade' || purpose.kind === 'buy-placement') &&
    purpose.fromStage === 'stall'
  const [placement, setPlacement] = useState<StorePlacement | null>(null)
  const [modePreference, setModePreference] = useState<'greenfield' | 'acquire'>('greenfield')

  const placementCost = useMemo(() => {
    if (!placement) return null
    const base = getStorePlacementCostCents(placement.mode, placement.competitorId, cityMap)
    const extra = purpose.kind === 'network-open' ? NETWORK_EXTRA_STORE_COST_CENTS : 0
    return base + extra
  }, [placement, cityMap, purpose.kind])

  const canConfirm = placement != null

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        {greenfieldOnly
          ? 'Выберите свободную клетку на карте — это будет адрес вашего магазина.'
          : 'Клик по свободной клетке — новая точка; клик по конкуренту — выкуп с готовой локацией.'}
      </Typography.Paragraph>

      {!greenfieldOnly ? (
        <Radio.Group
          value={modePreference}
          onChange={(e) => {
            setModePreference(e.target.value)
            setPlacement(null)
          }}
          optionType="button"
          buttonStyle="solid"
          options={[
            { label: 'Новая точка', value: 'greenfield' },
            { label: 'Выкуп конкурента', value: 'acquire' },
          ]}
        />
      ) : null}

      <CityMapDiagram
        state={state}
        mode="pick"
        selected={placement}
        onSelect={setPlacement}
        greenfieldOnly={!greenfieldOnly && modePreference === 'greenfield'}
        acquireOnly={!greenfieldOnly && modePreference === 'acquire'}
      />

      {placement ? (
        <Alert
          type="info"
          showIcon
          title={
            placement.mode === 'acquire'
              ? `Выкуп конкурента · клетка (${placement.position.x}, ${placement.position.y})`
              : `Новая точка · клетка (${placement.position.x}, ${placement.position.y})`
          }
          description={
            placementCost != null ? (
              <>
                Оценка расходов на размещение: <strong>{formatMoney(placementCost)}</strong>
                {purpose.kind === 'network-open' ? (
                  <> (включая надбавку сети {formatMoney(NETWORK_EXTRA_STORE_COST_CENTS)})</>
                ) : null}
                . Стоимость перехода этапа списывается отдельно.
              </>
            ) : null
          }
        />
      ) : (
        <Typography.Text type="secondary">Сначала выберите клетку на карте.</Typography.Text>
      )}

      <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
        <Button onClick={onCancel}>Отмена</Button>
        <Button
          type="primary"
          disabled={!canConfirm}
          onClick={() => {
            if (placement) onConfirm(placement)
          }}
        >
          Подтвердить размещение
        </Button>
      </Space>
    </Space>
  )
}

export function StorePlacementModal({
  open,
  onCancel,
  state,
  purpose,
  onConfirm,
}: StorePlacementModalProps) {
  const title =
    purpose.kind === 'buy-placement'
      ? purpose.fromStage === 'stall'
        ? 'Купить площадку под магазин'
        : 'Купить площадку под вторую точку сети'
      : purpose.kind === 'stage-upgrade'
        ? purpose.fromStage === 'stall'
          ? 'Точка для первого магазина'
          : 'Точка для второго магазина сети'
        : 'Новая точка сети на карте'

  const bodyKey =
    purpose.kind === 'stage-upgrade' || purpose.kind === 'buy-placement'
      ? `${purpose.kind}-${purpose.fromStage}`
      : 'network-open'

  return (
    <Modal
      title={title}
      open={open}
      onCancel={onCancel}
      footer={null}
      width="min(720px, calc(100vw - 32px))"
      destroyOnHidden
    >
      {open ? (
        <StorePlacementModalBody
          key={bodyKey}
          state={state}
          purpose={purpose}
          onCancel={onCancel}
          onConfirm={onConfirm}
        />
      ) : null}
    </Modal>
  )
}
