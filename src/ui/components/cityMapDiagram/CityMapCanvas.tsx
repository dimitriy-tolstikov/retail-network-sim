import { CityMapWorld, type CityMapWorldProps } from '../cityMap/CityMapWorld'
import { viewBoxToAttribute, type ViewBox } from '../cityMapIsoLayout'

/** The SVG shell: sky/haze background, shared defs and the memoized world. */
export function CityMapCanvas({
  viewBox,
  compact,
  patternId,
  world,
}: {
  viewBox: ViewBox
  compact: boolean
  patternId: string
  world: CityMapWorldProps
}) {
  return (
    <svg
      viewBox={viewBoxToAttribute(viewBox)}
      width="100%"
      role="img"
      className={
        compact
          ? 'city-map-svg city-map-svg--compact city-map-svg--iso'
          : 'city-map-svg city-map-svg--iso'
      }
      aria-label="Изометрическая карта города"
    >
      <defs>
        <linearGradient id={`iso-sky-${patternId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7ec8e3" />
          <stop offset="45%" stopColor="#87ceeb" />
          <stop offset="100%" stopColor="#b8e2f4" />
        </linearGradient>
        <radialGradient id={`iso-haze-${patternId}`} cx="50%" cy="28%" r="72%">
          <stop offset="0%" stopColor="rgba(255, 255, 255, 0.35)" />
          <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
        </radialGradient>
        <marker
          id={`iso-rival-arrow-${patternId}`}
          markerUnits="userSpaceOnUse"
          orient="auto"
          markerWidth={3}
          markerHeight={3}
          refX={2.6}
          refY={1.5}
          viewBox="0 0 3 3"
        >
          <path d="M0 0 L3 1.5 L0 3 Z" fill="#ea580c" fillOpacity={0.9} />
        </marker>
      </defs>
      <rect
        x={viewBox.x}
        y={viewBox.y}
        width={viewBox.w}
        height={viewBox.h}
        fill={`url(#iso-sky-${patternId})`}
      />
      <rect
        x={viewBox.x}
        y={viewBox.y}
        width={viewBox.w}
        height={viewBox.h}
        fill={`url(#iso-haze-${patternId})`}
        pointerEvents="none"
      />
      <CityMapWorld {...world} />
    </svg>
  )
}
