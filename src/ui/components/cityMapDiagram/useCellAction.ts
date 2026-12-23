import { useCallback } from 'react'
import {
  canPlaceGreenfieldStore,
  type MapPosition,
  type SimulationState,
  type StorePlacement,
} from '@/domain'
import type { CellOccupant } from '../cityMap/CityMapWorld'
import type { CityMapInteractionMode } from './types'

/**
 * Click/tap on a cell: selects a player store in view mode, or builds the
 * placement (greenfield/acquire) in pick mode.
 */
export function useCellAction({
  state,
  mode,
  occupantGrid,
  greenfieldOnly,
  onSelect,
  onActiveStoreSelect,
  onRevealCell,
}: {
  state: SimulationState
  mode: CityMapInteractionMode
  occupantGrid: CellOccupant[][]
  greenfieldOnly: boolean
  onSelect?: (placement: StorePlacement) => void
  onActiveStoreSelect?: (storeId: string) => void
  onRevealCell: (pos: MapPosition) => void
}): (pos: MapPosition) => void {
  return useCallback(
    (pos: MapPosition): void => {
      const occ = occupantGrid[pos.y]?.[pos.x]
      if (mode === 'view' && occ?.kind === 'player' && onActiveStoreSelect) {
        onActiveStoreSelect(occ.storeId)
        return
      }
      if (mode === 'view') {
        // Touch tap (no hover events): reveal cell info in the bottom hint.
        onRevealCell(pos)
        return
      }
      if (mode !== 'pick' || !onSelect) return
      if (greenfieldOnly) {
        if (occ?.kind !== 'empty' || !canPlaceGreenfieldStore(state, pos)) return
        onSelect({ position: pos, mode: 'greenfield' })
        return
      }
      if (occ?.kind === 'competitor') {
        onSelect({
          position: { ...pos },
          mode: 'acquire',
          competitorId: occ.rival.id,
        })
        return
      }
      if (occ?.kind === 'empty' && canPlaceGreenfieldStore(state, pos)) {
        onSelect({ position: pos, mode: 'greenfield' })
      }
    },
    [greenfieldOnly, mode, occupantGrid, onActiveStoreSelect, onRevealCell, onSelect, state],
  )
}
