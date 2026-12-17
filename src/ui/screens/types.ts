import type { SimulationState } from '@/domain'
import type { ScreenKey } from '@/ui/constants'

export interface ScreenProps {
  state: SimulationState
  runDomainAction: (action: (current: SimulationState) => SimulationState) => void
  onNavigate?: (screen: ScreenKey) => void
  activeStoreId: string
  setActiveStoreId: (storeId: string) => void
}
