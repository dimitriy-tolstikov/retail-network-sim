import type { MapPosition, SimulationState, StorePlacement } from '@/domain'

export type CityMapInteractionMode = 'view' | 'pick'

export interface CityMapDiagramProps {
  state: SimulationState
  mode?: CityMapInteractionMode
  selected?: StorePlacement | null
  onSelect?: (placement: StorePlacement) => void
  activeStoreId?: string
  onActiveStoreSelect?: (storeId: string) => void
  greenfieldOnly?: boolean
  acquireOnly?: boolean
  compact?: boolean
  showLayerControls?: boolean
}

export interface CityMapDiagramHandle {
  focusOnPosition: (position: MapPosition) => void
  focusOnStore: (storeId: string) => void
}
