import { Checkbox } from 'antd'
import { displayOptionsStyle } from './styles'

export function CityMapDisplayOptions({
  showCompetitorLabels,
  onShowCompetitorLabelsChange,
  showBuildingHeights,
  onShowBuildingHeightsChange,
}: {
  showCompetitorLabels: boolean
  onShowCompetitorLabelsChange: (value: boolean) => void
  showBuildingHeights: boolean
  onShowBuildingHeightsChange: (value: boolean) => void
}) {
  return (
    <div className="city-map-display-options" style={displayOptionsStyle}>
      <Checkbox
        checked={showCompetitorLabels}
        onChange={(e) => onShowCompetitorLabelsChange(e.target.checked)}
      >
        Подписи конкурентов
      </Checkbox>
      <Checkbox
        checked={showBuildingHeights}
        onChange={(e) => onShowBuildingHeightsChange(e.target.checked)}
      >
        Высота зданий
      </Checkbox>
    </div>
  )
}
