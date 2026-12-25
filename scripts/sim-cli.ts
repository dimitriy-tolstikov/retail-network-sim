#!/usr/bin/env -S npx tsx
/**
 * Agent-friendly CLI harness for the retail simulator.
 * No UI/browser needed: reads/writes a JSON state file and applies domain actions.
 *
 * Usage:
 *   npx tsx scripts/sim-cli.ts [--state <file>] <command> [args]
 *
 * Commands:
 *   status                       Show current state summary
 *   placements                   List valid greenfield placements + competitors
 *   order --store <id> --product <id> --qty <n> [--arrive-day <n>]
 *   withdraw --store <id> --amount <rubles>
 *   simulate --days <n>
 *   buy-placement --x <x> --y <y> [--mode greenfield|acquire] [--competitor <id>]
 *   credit --amount <rubles>
 *   repay-debt
 *   sell-asset --kind register|unlock|store
 *   upgrade [--x <x> --y <y>]  (без координат — если площадка уже куплена) [--mode greenfield|acquire] [--competitor <id>] [--network-x <x> --network-y <y> --network-mode ... --network-competitor <id>]
 *   open-store --x <x> --y <y> [--mode greenfield|acquire] [--competitor <id>] [--name <name>]
 *   buy-register [--store <id>]
 *   buy-unlock --id <unlockId>
 *   unlocks
 *   add-rule --product <id> [--id <ruleId>] [--min-stock <n>] [--order-qty <n>]
 *   set-price --product <id> --price <rubles>
 *   enable-rule --rule <id>
 *   disable-rule --rule <id>
 *   set-rule --rule <id> [--min-stock <n>] [--order-qty <n>] [--enabled true|false] [--product <id>]
 *   reset-adaptation
 *   reset [--seed <n>]
 *   clear-notice
 *   export [--out <file>]
 *   import --in <file>
 *   history [--limit <n>]
 *   help
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  DomainError,
  acquireCompetitorStore,
  buyAutomationUnlock,
  buyStorePlacement,
  getCreditLimitCents,
  getDebtCents,
  getSellableAssets,
  repayDebt,
  sellAsset,
  takeCredit,
  listUnlockStatuses,
  buyCashRegister,
  canPlaceGreenfieldStore,
  createInitialState,
  createRandomMapGenerationSeed,
  deliverPendingOrders,
  evaluateStageProgress,
  ensureCityMap,
  formatMoney,
  getCityCellKind,
  getCityMap,
  getProductStockQuantity,
  getStorePlacementCostCents,
  openNetworkStoreAt,
  placeOrder,
  resetAdaptation,
  updateCatalogProduct,
  simulateDays,
  upgradeStage,
  applyWithdraw,
  clearSimulationNotice,
  type SimulationState,
  type StorePlacement,
} from '../src/domain/index.ts'

type Args = Record<string, string | boolean>

function parseArgs(argv: string[]): { command: string; args: Args; stateFile: string } {
  const args: Args = {}
  let command = 'status'
  let stateFile = process.env.SIM_STATE || '/tmp/opencode/sim-state.json'
  const positional: string[] = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (a === '--state') {
      stateFile = argv[++i] ?? stateFile
    } else if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = argv[i + 1]
      if (!next || next.startsWith('--')) {
        args[key] = true
      } else {
        args[key] = next
        i++
      }
    } else {
      positional.push(a)
    }
  }
  if (positional[0]) command = positional[0]
  return { command, args, stateFile }
}

function load(stateFile: string): SimulationState {
  if (!fs.existsSync(stateFile)) {
    const state = ensureCityMap(createInitialState({ mapGenerationSeed: 42 }))
    save(stateFile, state)
    return state
  }
  const raw = fs.readFileSync(stateFile, 'utf8')
  return ensureCityMap(JSON.parse(raw) as SimulationState)
}

function save(stateFile: string, state: SimulationState): void {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true })
  fs.writeFileSync(stateFile, JSON.stringify(state, null, 2))
}

function rublesToCents(v: string): number {
  const n = Number(v.replace(',', '.'))
  if (!Number.isFinite(n)) throw new Error(`Invalid money amount: ${v}`)
  return Math.round(n * 100)
}

function intArg(args: Args, name: string, fallback?: number): number {
  const raw = args[name]
  if (raw === undefined || raw === true) {
    if (fallback !== undefined) return fallback
    throw new Error(`Missing --${name}`)
  }
  const n = Number(raw)
  if (!Number.isInteger(n)) throw new Error(`--${name} must be integer`)
  return n
}

function strArg(args: Args, name: string, fallback?: string): string {
  const raw = args[name]
  if (raw === undefined || raw === true) {
    if (fallback !== undefined) return fallback
    throw new Error(`Missing --${name}`)
  }
  return String(raw)
}

let idCounter = 0
function makeId(prefix: string): string {
  idCounter += 1
  return `${prefix}-${Date.now()}-${idCounter}`
}
function nowIso(): string {
  return new Date().toISOString()
}

function printStatus(state: SimulationState): void {
  const progress = evaluateStageProgress(state)
  console.log(`=== SIM STATUS ===`)
  console.log(`Day: ${state.day} | Stage: ${state.stage} -> ${progress.next ?? 'MAX'}`)
  console.log(
    `Company cash: ${formatMoney(state.companyCashCents)} (${state.companyCashCents} cents)`,
  )
  console.log(`Owner cash:   ${formatMoney(state.ownerCashCents)} (${state.ownerCashCents} cents)`)
  console.log(
    `Debt: ${formatMoney(getDebtCents(state))} (overdue ${state.debtOverdueDays ?? 0}d, credit limit ${formatMoney(getCreditLimitCents(state))}, 1%/day, collectors at 7d)`,
  )
  if (state.purchasedPlacement)
    console.log(
      `Purchased placement: (${state.purchasedPlacement.position.x},${state.purchasedPlacement.position.y}) ${state.purchasedPlacement.mode} paid ${formatMoney(state.purchasedPlacement.costCents)} for stage ${state.purchasedPlacement.forStage}`,
    )
  for (const a of getSellableAssets(state))
    console.log(
      `  sellable: ${a.kind} "${a.label}" sell=${formatMoney(a.voluntaryValueCents)} collector=${formatMoney(a.collectorValueCents)}`,
    )
  console.log(`Cash registers: ${state.cashRegisters}`)
  console.log(`Stores (${state.stores.length}):`)
  for (const store of state.stores) {
    const pos = store.position ? `@(${store.position.x},${store.position.y})` : '(no position)'
    console.log(`  - ${store.id} "${store.name}" ${pos}`)
    for (const product of state.catalog) {
      const qty = getProductStockQuantity(store, product.id)
      if (qty > 0) {
        console.log(`      ${product.id} ${product.name}: ${qty} pcs`)
      }
    }
    const totalUnits = state.catalog.reduce((s, p) => s + getProductStockQuantity(store, p.id), 0)
    console.log(`      TOTAL: ${totalUnits} pcs`)
  }
  console.log(`Catalog (${state.catalog.length}):`)
  for (const p of state.catalog) {
    const shelf = p.shelfLifeDays ? `, shelf ${p.shelfLifeDays}d` : ''
    console.log(
      `  - ${p.id} "${p.name}" cost=${formatMoney(p.costCents)} price=${formatMoney(p.priceCents)}${shelf}`,
    )
  }
  console.log(`Pending orders (${state.pendingOrders.length}):`)
  for (const o of state.pendingOrders) {
    const product = state.catalog.find((p) => p.id === o.productId)
    console.log(
      `  - ${o.id} store=${o.storeId} ${o.productId}(${product?.name ?? '?'}) qty=${o.quantity} arrivesDay=${o.arriveOnDay} placedDay=${o.placedOnDay} cost=${formatMoney(o.totalCostCents)}`,
    )
  }
  console.log(`Automation rules (${state.automationRules.length}):`)
  for (const r of state.automationRules) {
    console.log(
      `  - ${r.id} enabled=${r.enabled} product=${r.productId} minStock=${r.minStock} orderQty=${r.orderQty} scope=${r.scope ?? 'single'} mode=${r.orderMode ?? 'fixed'}`,
    )
  }
  console.log(`Stage requirements:`)
  for (const req of progress.requirements) {
    console.log(`  - [${req.met ? 'x' : ' '}] ${req.label}`)
  }
  console.log(
    `Can upgrade: ${progress.canUpgrade} | stage fee: ${progress.upgradeCostCents != null ? formatMoney(progress.upgradeCostCents) : '-'} | placement still to pay: ${progress.placementCostCents != null ? formatMoney(progress.placementCostCents) : '-'} (purchased=${progress.placementPurchased}, canBuy=${progress.canBuyPlacement}) | rent ${formatMoney(progress.currentDailyRentCents)} -> ${progress.nextDailyRentCents != null ? formatMoney(progress.nextDailyRentCents) : 'MAX'}/day`,
  )
  if (state.lastRunNotice) {
    console.log(
      `LAST RUN NOTICE: day=${state.lastRunNotice.day} code=${state.lastRunNotice.code} message=${state.lastRunNotice.message}`,
    )
  }
  const history = state.dailyRevenueHistory ?? []
  if (history.length > 0) {
    const last = history.slice(-5)
    console.log(`Recent daily revenue (last ${last.length}):`)
    for (const h of last) {
      console.log(`  day ${h.day}: revenue=${formatMoney(h.revenueCents)} units=${h.unitsSold}`)
    }
  }
  console.log(
    `Automation unlocks (${state.automationUnlocks.length}): ${state.automationUnlocks.join(', ') || '(none)'}`,
  )
  console.log(`Operations count: ${state.operations.length}`)
}

function listPlacements(state: SimulationState): void {
  const map = getCityMap(state)
  console.log(`=== MAP ${map.width}x${map.height} ===`)
  console.log(`Competitors (${map.competitors.length}):`)
  for (const c of map.competitors) {
    console.log(
      `  - ${c.id} "${c.name}" brand=${c.brand} @(${c.position.x},${c.position.y}) estRevenue=${formatMoney(c.estimatedDailyRevenueCents)}/day`,
    )
    const prices = Object.entries(c.priceCents)
      .map(([pid, cents]) => {
        const p = state.catalog.find((x) => x.id === pid)
        return `${p?.name ?? pid}=${formatMoney(cents)}`
      })
      .join(', ')
    console.log(`      prices: ${prices || '(none)'}`)
  }
  // list a few valid greenfield cells (sample) so agent can pick
  const valid: Array<{ x: number; y: number; kind: string; distToStore: number }> = []
  const storePos = state.stores.find((s) => s.position)?.position
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const pos = { x, y }
      if (canPlaceGreenfieldStore(state, pos)) {
        const kind = getCityCellKind(map, pos)
        const dist = storePos ? Math.abs(storePos.x - x) + Math.abs(storePos.y - y) : 0
        valid.push({ x, y, kind, distToStore: dist })
      }
    }
  }
  console.log(`Valid greenfield cells: ${valid.length}`)
  // show a small sample: closest to existing store, and a few spread out
  const sorted = [...valid].sort((a, b) => a.distToStore - b.distToStore || a.y - b.y || a.x - b.x)
  const sample = [...sorted.slice(0, 10), ...sorted.slice(-5)]
  const seen = new Set<string>()
  console.log(`Sample placements (pick any valid cell):`)
  for (const cell of sample) {
    const k = `${cell.x},${cell.y}`
    if (seen.has(k)) continue
    seen.add(k)
    console.log(`  - (${cell.x},${cell.y}) kind=${cell.kind} distToStore=${cell.distToStore}`)
  }
}

function parsePlacement(args: Args, prefix = ''): StorePlacement {
  const px = prefix ? `${prefix}-x` : 'x'
  const py = prefix ? `${prefix}-y` : 'y'
  const pmode = prefix ? `${prefix}-mode` : 'mode'
  const pcomp = prefix ? `${prefix}-competitor` : 'competitor'
  const x = intArg(args, px)
  const y = intArg(args, py)
  const mode = strArg(args, pmode, 'greenfield') as 'greenfield' | 'acquire'
  if (mode !== 'greenfield' && mode !== 'acquire') throw new Error(`Invalid mode ${mode}`)
  const competitorId = args[pcomp] && args[pcomp] !== true ? String(args[pcomp]) : undefined
  return { position: { x, y }, mode, competitorId }
}

function main(): void {
  process.stdout.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EPIPE') process.exit(0)
    throw err
  })
  const { command, args, stateFile } = parseArgs(process.argv.slice(2))

  if (command === 'help' || args['help']) {
    console.log(`sim-cli commands:
  status
  placements
  order --store <id> --product <id> --qty <n> [--arrive-day <n>]
  withdraw --store <id> --amount <rubles>
  simulate --days <n>
  upgrade --x <x> --y <y> [--mode greenfield|acquire] [--competitor <id>] [--network-x <x> --network-y <y> --network-mode ... --network-competitor <id>]
  open-store --x <x> --y <y> [--mode greenfield|acquire] [--competitor <id>] [--name <name>]
  acquire --competitor <id> [--name <name>]
  buy-register [--store <id>]
  buy-unlock --id <unlockId>
  unlocks
  add-rule --product <id> [--id <ruleId>] [--min-stock <n>] [--order-qty <n>] [--enabled true|false] [--scope single|...] [--mode fixed|...]
  set-price --product <id> --price <rubles>
  enable-rule --rule <id>
  disable-rule --rule <id>
  set-rule --rule <id> [--min-stock <n>] [--order-qty <n>] [--enabled true|false] [--product <id>]
  reset-adaptation
  reset [--seed <n>]
  clear-notice
  export [--out <file>]
  import --in <file>
  history [--limit <n>]
State file: --state <path> (default /tmp/opencode/sim-state.json or $SIM_STATE)`)
    return
  }

  if (command === 'reset') {
    const seed = args['seed'] !== undefined ? intArg(args, 'seed') : 42
    const state = ensureCityMap(createInitialState({ mapGenerationSeed: seed }))
    save(stateFile, state)
    console.log(`Reset. Seed=${seed}`)
    printStatus(state)
    return
  }

  if (command === 'import') {
    const inFile = strArg(args, 'in')
    const raw = fs.readFileSync(inFile, 'utf8')
    const state = JSON.parse(raw) as SimulationState
    // basic shape check
    if (!state || typeof state !== 'object' || !Array.isArray(state.stores)) {
      throw new Error('Invalid state JSON')
    }
    save(stateFile, state)
    console.log(`Imported from ${inFile}`)
    printStatus(state)
    return
  }

  let state = load(stateFile)

  try {
    switch (command) {
      case 'status': {
        printStatus(state)
        break
      }
      case 'placements': {
        listPlacements(state)
        break
      }
      case 'order': {
        const storeId = strArg(args, 'store', state.stores[0]?.id)
        const productId = strArg(args, 'product')
        const qty = intArg(args, 'qty')
        const arriveOnDay =
          args['arrive-day'] !== undefined ? intArg(args, 'arrive-day') : undefined
        state = placeOrder(state, {
          storeId,
          productId,
          quantity: qty,
          arriveOnDay,
          at: nowIso(),
          operationId: makeId('op-order'),
          orderId: makeId('pending'),
        })
        save(stateFile, state)
        console.log(
          `OK: ordered ${qty} of ${productId} for ${storeId}${arriveOnDay ? ` arriveDay=${arriveOnDay}` : ''}`,
        )
        printStatus(state)
        break
      }
      case 'withdraw': {
        const storeId = strArg(args, 'store', state.stores[0]?.id)
        const amountCents = rublesToCents(strArg(args, 'amount'))
        state = applyWithdraw(state, {
          storeId,
          amountCents,
          at: nowIso(),
          operationId: makeId('op-withdraw'),
        })
        save(stateFile, state)
        console.log(`OK: withdrew ${formatMoney(amountCents)}`)
        printStatus(state)
        break
      }
      case 'simulate': {
        const days = intArg(args, 'days', 1)
        state = simulateDays(state, {
          days,
          nowIso: nowIso(),
          idFactory: (() => {
            let n = 0
            return () => makeId(`sim-${n++}`)
          })(),
        })
        save(stateFile, state)
        console.log(`OK: simulated ${days} day(s)`)
        printStatus(state)
        break
      }
      case 'buy-placement': {
        const placement = parsePlacement(args)
        state = buyStorePlacement(state, {
          placement,
          at: nowIso(),
          operationId: makeId('op-buy-placement'),
        })
        save(stateFile, state)
        console.log('OK: bought placement (stage fee still to pay via upgrade)')
        printStatus(state)
        break
      }
      case 'credit': {
        state = takeCredit(state, {
          amountCents: rublesToCents(strArg(args, 'amount')),
          at: nowIso(),
          operationId: makeId('op-credit'),
        })
        save(stateFile, state)
        console.log('OK: credit taken')
        printStatus(state)
        break
      }
      case 'repay-debt': {
        state = repayDebt(state, { at: nowIso(), operationId: makeId('op-repay') })
        save(stateFile, state)
        console.log('OK: debt repaid')
        printStatus(state)
        break
      }
      case 'sell-asset': {
        const kind = strArg(args, 'kind') as 'register' | 'unlock' | 'store'
        state = sellAsset(state, { kind, at: nowIso(), operationId: makeId('op-sell') })
        save(stateFile, state)
        console.log('OK: asset sold')
        printStatus(state)
        break
      }
      case 'upgrade': {
        const placement = args['x'] !== undefined ? parsePlacement(args) : undefined
        let networkStorePlacement: StorePlacement | undefined
        if (args['network-x'] !== undefined) {
          networkStorePlacement = parsePlacement(args, 'network')
        }
        const before = state.stage
        state = upgradeStage(state, {
          at: nowIso(),
          operationId: makeId('op-upgrade'),
          ...(placement ? { placement } : {}),
          ...(networkStorePlacement ? { networkStorePlacement } : {}),
        })
        save(stateFile, state)
        console.log(`OK: upgraded ${before} -> ${state.stage}`)
        printStatus(state)
        break
      }
      case 'open-store': {
        const placement = parsePlacement(args)
        const name = args['name'] && args['name'] !== true ? String(args['name']) : undefined
        state = openNetworkStoreAt(state, {
          position: placement.position,
          mode: placement.mode,
          competitorId: placement.competitorId,
          storeName: name,
          at: nowIso(),
          operationId: makeId('op-open-store'),
        })
        save(stateFile, state)
        console.log(`OK: opened store`)
        printStatus(state)
        break
      }
      case 'acquire': {
        const competitorId = strArg(args, 'competitor')
        const name = args['name'] && args['name'] !== true ? String(args['name']) : undefined
        state = acquireCompetitorStore(state, competitorId, {
          at: nowIso(),
          operationId: makeId('op-acquire'),
          storeName: name,
        })
        save(stateFile, state)
        console.log(`OK: acquired ${competitorId}`)
        printStatus(state)
        break
      }
      case 'buy-unlock': {
        const unlockId = strArg(args, 'id') as any
        state = buyAutomationUnlock(state, unlockId, {
          at: nowIso(),
          operationId: makeId('op-unlock'),
        })
        save(stateFile, state)
        console.log(`OK: bought unlock ${unlockId}`)
        printStatus(state)
        break
      }
      case 'add-rule': {
        const rule = {
          id: strArg(args, 'id', makeId('rule')),
          productId: strArg(args, 'product'),
          minStock: intArg(args, 'min-stock', 10),
          orderQty: intArg(args, 'order-qty', 20),
          enabled: args['enabled'] === undefined ? true : String(args['enabled']) === 'true',
          scope: (args['scope'] ? String(args['scope']) : 'single') as any,
          orderMode: (args['mode'] ? String(args['mode']) : 'fixed') as any,
        }
        state = { ...state, automationRules: [...state.automationRules, rule] }
        save(stateFile, state)
        console.log(`OK: added rule ${rule.id}`)
        printStatus(state)
        break
      }
      case 'buy-register': {
        const storeId = args['store'] && args['store'] !== true ? String(args['store']) : undefined
        state = buyCashRegister(state, {
          at: nowIso(),
          operationId: makeId('op-register'),
          storeId,
        })
        save(stateFile, state)
        console.log(`OK: bought cash register`)
        printStatus(state)
        break
      }
      case 'set-price': {
        const productId = strArg(args, 'product')
        const priceCents = rublesToCents(strArg(args, 'price'))
        state = updateCatalogProduct(state, productId, { priceCents })
        save(stateFile, state)
        console.log(`OK: set price for ${productId} to ${formatMoney(priceCents)}`)
        printStatus(state)
        break
      }
      case 'clear-notice': {
        state = clearSimulationNotice(state)
        save(stateFile, state)
        console.log('OK: cleared notice')
        printStatus(state)
        break
      }
      case 'enable-rule': {
        const ruleId = strArg(args, 'rule')
        state = {
          ...state,
          automationRules: state.automationRules.map((r) =>
            r.id === ruleId ? { ...r, enabled: true } : r,
          ),
        }
        save(stateFile, state)
        console.log(`OK: enabled ${ruleId}`)
        printStatus(state)
        break
      }
      case 'disable-rule': {
        const ruleId = strArg(args, 'rule')
        state = {
          ...state,
          automationRules: state.automationRules.map((r) =>
            r.id === ruleId ? { ...r, enabled: false } : r,
          ),
        }
        save(stateFile, state)
        console.log(`OK: disabled ${ruleId}`)
        printStatus(state)
        break
      }
      case 'set-rule': {
        const ruleId = strArg(args, 'rule')
        state = {
          ...state,
          automationRules: state.automationRules.map((r) => {
            if (r.id !== ruleId) return r
            return {
              ...r,
              ...(args['min-stock'] !== undefined ? { minStock: intArg(args, 'min-stock') } : {}),
              ...(args['order-qty'] !== undefined ? { orderQty: intArg(args, 'order-qty') } : {}),
              ...(args['product'] !== undefined ? { productId: strArg(args, 'product') } : {}),
              ...(args['enabled'] !== undefined
                ? { enabled: String(args['enabled']) === 'true' }
                : {}),
            }
          }),
        }
        save(stateFile, state)
        console.log(`OK: updated rule ${ruleId}`)
        printStatus(state)
        break
      }
      case 'reset-adaptation': {
        state = resetAdaptation(state)
        save(stateFile, state)
        console.log(`OK: reset adaptation`)
        printStatus(state)
        break
      }
      case 'export': {
        const out = args['out'] && args['out'] !== true ? String(args['out']) : ''
        const json = JSON.stringify(state, null, 2)
        if (out) {
          fs.mkdirSync(path.dirname(out), { recursive: true })
          fs.writeFileSync(out, json)
          console.log(`Exported to ${out}`)
        } else {
          console.log(json)
        }
        break
      }
      case 'unlocks': {
        const statuses = listUnlockStatuses(state)
        console.log('=== AUTOMATION UNLOCKS ===')
        for (const u of statuses) {
          const mark = u.granted ? 'x' : ' '
          const price = u.costCents > 0 ? formatMoney(u.costCents) : 'free'
          const reason = u.blockedReason ? ` (${u.blockedReason})` : ''
          console.log(
            `  - [${mark}] ${u.id} "${u.title}" cost=${price}${reason}${u.canPurchase ? ' [CAN BUY]' : ''}`,
          )
        }
        break
      }
      case 'history': {
        const limit = args['limit'] !== undefined ? intArg(args, 'limit') : 20
        const ops = state.operations.slice(-limit)
        console.log(`=== OPERATIONS (last ${ops.length} of ${state.operations.length}) ===`)
        for (const op of ops) {
          const extra =
            op.type === 'order'
              ? ` product=${op.productId} qty=${op.quantity} total=${formatMoney(op.totalCostCents)} pending=${op.pendingOrderId}`
              : op.type === 'supply'
                ? ` product=${op.productId} qty=${op.quantity}`
                : op.type === 'sale'
                  ? ` product=${op.productId} qty=${op.quantity} rev=${formatMoney(op.totalRevenueCents)}`
                  : op.type === 'withdraw'
                    ? ` amount=${formatMoney(op.amountCents)}`
                    : op.type === 'upgrade'
                      ? ` ${op.fromStage}->${op.toStage} cost=${formatMoney(op.amountCents)}`
                      : op.type === 'store_open'
                        ? ` cost=${formatMoney(op.amountCents)} ${op.description}`
                        : op.type === 'rent'
                          ? ` amount=${formatMoney(op.amountCents)}`
                          : op.type === 'storage'
                            ? ` amount=${formatMoney(op.amountCents)}`
                            : op.type === 'writeoff'
                              ? ` product=${op.productId} qty=${op.quantity} loss=${formatMoney(op.lossCents)}`
                              : ''
          console.log(`  ${op.createdAt} [${op.type}] store=${op.storeId}${extra}`)
        }
        break
      }
      default:
        console.error(`Unknown command: ${command}`)
        console.error(`Run: npx tsx scripts/sim-cli.ts help`)
        process.exit(2)
    }
  } catch (caught) {
    if (caught instanceof DomainError) {
      console.error(`DOMAIN_ERROR ${caught.code}: ${caught.message}`)
      process.exit(1)
    }
    throw caught
  }
}

main()
