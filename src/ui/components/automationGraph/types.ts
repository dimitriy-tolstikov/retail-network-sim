import type { AutomationUnlockId } from '@/domain/automationUnlockCatalog'

export type UpgradeGraphEdge = {
  from: AutomationUnlockId
  to: AutomationUnlockId
  fromLayer: number
  toLayer: number
  fromX: number
  fromY: number
  toX: number
  toY: number
  /** Bottom-side exit port X on the source card. */
  exitX: number
  /** Top-side entry port X on the target card. */
  entryX: number
}

export type UpgradeGraphNode = {
  id: AutomationUnlockId
  layer: number
  subRow: number
  x: number
  y: number
  width: number
  height: number
}

export type UpgradeGraphLayout = {
  nodes: UpgradeGraphNode[]
  edges: UpgradeGraphEdge[]
  width: number
  height: number
  layerCount: number
  /** Y center of connector corridor below each depth layer index */
  wireBelowLayer: Readonly<Record<number, number>>
  /** Y positions for dashed guides between depth bands */
  corridorDividerYs: number[]
}

/** A point of an orthogonal connector polyline. */
export type PathPoint = { x: number; y: number }

/** Axis-aligned segment between two path points. */
export type OrthoSeg = { x1: number; y1: number; x2: number; y2: number; vertical: boolean }

/** Candidate route for one graph edge. */
export type RoutePlan = {
  edgeIndex: number
  channelX: number
  points: PathPoint[]
}

/** Vertical trunk already taken by a route. */
export type TrunkReservation = { x: number; yMin: number; yMax: number }
