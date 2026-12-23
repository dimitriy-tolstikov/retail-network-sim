export interface HoverCardPlacement {
  left: number
  top: number
}

/** Constant gap between the pointer and the card's bottom edge. */
export const HOVER_CARD_MARGIN = 24

export interface PlaceHoverCardOptions {
  pointerX: number
  pointerY: number
  hostWidth: number
  hostHeight: number
  cardWidth: number
  cardHeight: number
  /** Vertical gap between pointer and card bottom edge. */
  margin?: number
}

/**
 * Card floats above the pointer (bottom edge at pointerY - margin),
 * clamped so it stays fully inside the map host on both axes.
 */
export function placeHoverCard(opts: PlaceHoverCardOptions): HoverCardPlacement {
  const margin = opts.margin ?? HOVER_CARD_MARGIN

  let left = opts.pointerX - opts.cardWidth / 2
  const maxLeft = opts.hostWidth - opts.cardWidth - margin
  left = maxLeft >= margin ? Math.max(margin, Math.min(maxLeft, left)) : margin

  const minTop = opts.cardHeight + margin
  const maxTop = opts.hostHeight - margin
  const top = maxTop >= minTop ? Math.max(minTop, Math.min(maxTop, opts.pointerY - margin)) : minTop

  return { left, top }
}
