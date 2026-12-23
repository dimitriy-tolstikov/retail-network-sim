export interface HoverCardPlacement {
  left: number
  top: number
}

export interface PlaceHoverCardOptions {
  pointerX: number
  pointerY: number
  hostWidth: number
  hostHeight: number
  cardWidth: number
  cardHeight: number
  /** Vertical gap between pointer and card bottom edge. */
  margin?: number
  /** Extra upward offset in CSS px (tracks map zoom / building height). */
  liftOffsetY?: number
}

/**
 * Card floats above the pointer (bottom edge at pointerY - margin - lift),
 * clamped so it stays fully inside the map host on both axes.
 */
export function placeHoverCard(opts: PlaceHoverCardOptions): HoverCardPlacement {
  const margin = opts.margin ?? 10
  const lift = opts.liftOffsetY ?? 0

  let left = opts.pointerX - opts.cardWidth / 2
  const maxLeft = opts.hostWidth - opts.cardWidth - margin
  left = maxLeft >= margin ? Math.max(margin, Math.min(maxLeft, left)) : margin

  const minTop = opts.cardHeight + margin
  const maxTop = opts.hostHeight - margin
  const top =
    maxTop >= minTop ? Math.max(minTop, Math.min(maxTop, opts.pointerY - margin - lift)) : minTop

  return { left, top }
}
