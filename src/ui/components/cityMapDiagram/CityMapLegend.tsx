import { ISO_PLATE_COLORS } from '../cityMapIsoLayout'
import { legendItemStyle, legendStyle, swatchStyle } from './styles'

export function CityMapLegend() {
  return (
    <div className="city-map-legend" style={legendStyle}>
      <span style={legendItemStyle}>
        <span style={{ ...swatchStyle, borderRadius: '50%', background: '#14b8a6' }} />
        Ваши магазины
      </span>
      <span style={legendItemStyle}>
        <span style={{ ...swatchStyle, background: '#fde047', borderColor: '#ca8a04' }} />
        Свободное помещение
      </span>
      <span style={legendItemStyle}>
        <span style={{ ...swatchStyle, background: '#fdba74', borderColor: '#ea580c' }} />
        Конкуренты
      </span>
      <span style={legendItemStyle}>
        <span style={{ ...swatchStyle, background: ISO_PLATE_COLORS.residential_high }} />
        Плотная застройка
      </span>
      <span style={legendItemStyle}>
        <span style={{ ...swatchStyle, background: ISO_PLATE_COLORS.street }} />
        Улицы
      </span>
    </div>
  )
}
