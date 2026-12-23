import { CITY_MAP_HEIGHT, CITY_MAP_WIDTH } from '../economy'
import type { CityCellKind, CityDistrict, CityLayoutVariant, MapPosition } from '../types'
import { classifyDistrictCell, commercialSlotCount, hasStreetNeighbor } from './buildings'
import { buildDistricts, districtOwnerGrid, erodeDistrictBorders } from './districts'
import { pickMaximinPositions } from './positions'
import { buildStreetNetwork } from './streets'
import { sampleTerrain } from './terrain'

export interface CityLayout {
  cells: CityCellKind[]
  /** District centers used for map labels and the default stall spot. */
  districts: CityDistrict[]
}

export function buildCityLayout(
  width = CITY_MAP_WIDTH,
  height = CITY_MAP_HEIGHT,
  variant: CityLayoutVariant = 'classic',
  generationSeed = 0,
): CityLayout {
  const isLand = (x: number, y: number): boolean =>
    !sampleTerrain(x, y, width, height, variant, generationSeed).isVoid

  const landCells: MapPosition[] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isLand(x, y)) landCells.push({ x, y })
    }
  }

  const districts = buildDistricts(landCells, width, height)
  const owner = erodeDistrictBorders(
    districtOwnerGrid(width, height, districts, isLand),
    width,
    height,
  )
  const streets = buildStreetNetwork(width, height, districts, owner, generationSeed)

  const cells: CityCellKind[] = []
  // Shop spaces are placed after the terrain pass: maximin over every
  // street-facing residential cell spreads them across the whole city
  // instead of letting noise cluster them in one district.
  const commercialCandidates: MapPosition[] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (streets[y]![x]) {
        cells.push('street')
        continue
      }
      const districtIndex = owner[y]![x]!
      if (districtIndex < 0 || !isLand(x, y)) {
        cells.push('void')
        continue
      }
      const kind = classifyDistrictCell(x, y, districts[districtIndex]!.zone, generationSeed)
      cells.push(kind)
      if (kind.startsWith('residential') && hasStreetNeighbor(streets, width, height, x, y)) {
        commercialCandidates.push({ x, y })
      }
    }
  }
  const builtLandCells = cells.reduce((count, kind) => (kind === 'void' ? count : count + 1), 0)
  for (const spot of pickMaximinPositions(
    commercialCandidates,
    commercialSlotCount(builtLandCells),
    width,
    height,
  )) {
    cells[spot.y * width + spot.x] = 'commercial'
  }
  return {
    cells,
    districts: districts.map((district) => ({
      position: district.position,
      zone: district.zone,
    })),
  }
}

export function buildDefaultCityCells(
  width = CITY_MAP_WIDTH,
  height = CITY_MAP_HEIGHT,
  variant: CityLayoutVariant = 'classic',
  generationSeed = 0,
): CityCellKind[] {
  return buildCityLayout(width, height, variant, generationSeed).cells
}
