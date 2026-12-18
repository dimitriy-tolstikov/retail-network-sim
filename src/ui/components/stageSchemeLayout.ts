export const SIDE_CARD_W = 130
export const SIDE_CARD_H = 72
export const SIDE_STACK_GAP = 16
export const WAREHOUSE_W = 320
export const WAREHOUSE_X = 200
export const WAREHOUSE_Y = 140
export const INBOUND_X = 40
export const RIGHT_X = WAREHOUSE_X + WAREHOUSE_W + 40

/** Layout for the wide stall/shop scheme — kept pure for alignment tests. */
export function stallWideLayout(productCount: number) {
  const rows = Math.max(1, Math.ceil(Math.max(productCount, 1) / 3))
  const warehouseHeight = 44 + rows * 36 + 28
  const warehouseMidY = WAREHOUSE_Y + warehouseHeight / 2
  const inboundY = warehouseMidY - SIDE_CARD_H / 2
  const stackHeight = SIDE_CARD_H * 2 + SIDE_STACK_GAP
  const stackY = warehouseMidY - stackHeight / 2
  const companyY = stackY
  const ownerY = stackY + SIDE_CARD_H + SIDE_STACK_GAP
  const companyMidY = companyY + SIDE_CARD_H / 2
  const ownerMidY = ownerY + SIDE_CARD_H / 2

  return {
    warehouseHeight,
    warehouseMidY,
    inboundY,
    companyY,
    ownerY,
    inboundPath: `M${INBOUND_X + SIDE_CARD_W} ${warehouseMidY} L${WAREHOUSE_X} ${warehouseMidY}`,
    companyPath: `M${WAREHOUSE_X + WAREHOUSE_W} ${companyMidY} L${RIGHT_X} ${companyMidY}`,
    ownerPath: `M${WAREHOUSE_X + WAREHOUSE_W} ${ownerMidY} L${RIGHT_X} ${ownerMidY}`,
  }
}
