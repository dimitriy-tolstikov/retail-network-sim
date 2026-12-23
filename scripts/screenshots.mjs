#!/usr/bin/env node
/**
 * Generates deterministic demo states with the real domain code and captures
 * screenshots of the main screens with Playwright.
 *
 * Usage: npm run screenshots
 * Env: CHROMIUM_PATH (optional) — path to a Chromium binary.
 *
 * Output: docs/screenshots/*.png
 */
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(rootDir, 'docs/screenshots')

function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH
  const cacheDir = path.join(os.homedir(), '.cache', 'ms-playwright')
  if (!existsSync(cacheDir)) return undefined
  const builds = readdirSync(cacheDir)
    .filter((name) => /^chromium-\d+$/.test(name))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
  for (const build of builds) {
    for (const relative of [
      'chrome-linux64/chrome',
      'chrome-linux/chrome',
      'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
    ]) {
      const candidate = path.join(cacheDir, build, relative)
      if (existsSync(candidate)) return candidate
    }
  }
  return undefined
}

function createDemoTools(domain) {
  let counter = 0
  const nextId = () => `demo-${String(++counter).padStart(5, '0')}`
  const at = (dayOffset, hour = 9) =>
    new Date(Date.UTC(2026, 11, 1, hour, 0, 0) + dayOffset * 86_400_000).toISOString()
  return { nextId, at }
}

function findPlacement(domain, state) {
  const map = domain.getCityMap(state)
  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      const position = { x, y }
      if (domain.canPlaceGreenfieldStore(state, position)) return position
    }
  }
  throw new Error('Не нашлось свободной торговой клетки на карте')
}

function placeOrder(domain, state, tools, storeId, productId, quantity, arriveOnDay) {
  return domain.placeOrder(state, {
    storeId,
    productId,
    quantity,
    at: tools.at(state.day),
    operationId: tools.nextId(),
    orderId: tools.nextId(),
    ...(arriveOnDay ? { arriveOnDay } : {}),
  })
}

function simulateOneDayAtATime(domain, state, tools, days) {
  let next = state
  for (let day = 0; day < days; day += 1) {
    next = domain.simulateDays(next, {
      days: 1,
      idFactory: tools.nextId,
      nowIso: tools.at(next.day),
    })
  }
  return next
}

function buildStallState(domain) {
  const tools = createDemoTools(domain)
  let state = domain.createInitialState({ mapGenerationSeed: 12 })

  for (const [productId, quantity] of [
    ['prod-milk', 40],
    ['prod-bread', 60],
    ['prod-eggs', 30],
    ['prod-water', 50],
  ]) {
    state = placeOrder(domain, state, tools, 'store-1', productId, quantity)
  }

  state = simulateOneDayAtATime(domain, state, tools, 3)

  state = domain.applyWithdraw(state, {
    storeId: 'store-1',
    amountCents: 500_000,
    at: tools.at(state.day),
    operationId: tools.nextId(),
  })
  state = placeOrder(domain, state, tools, 'store-1', 'prod-cheese', 20)

  return state
}

const NETWORK_UNLOCKS = [
  'onec-core',
  'mem-rules-5',
  'act-fill-to',
  'cond-pending',
  'scope-stall-five',
  'cond-days-cover',
  'demand-analytics',
  'scope-full-catalog',
  'intel-price-monitor',
  'stats-dashboard',
]

const STORE_ORDER_PLAN = [
  ['prod-milk', 40],
  ['prod-bread', 60],
  ['prod-eggs', 30],
  ['prod-water', 40],
  ['prod-cheese', 20],
  ['prod-butter', 15],
  ['prod-sausage', 10],
]

function buildNetworkState(domain) {
  const tools = createDemoTools(domain)
  let state = domain.createInitialState({ mapGenerationSeed: 23 })
  state = domain.setAdaptationEconomy(state, { salesTaxRate: 0.06, supplyDutyRate: 0.02 })
  state = domain.grantDebugCompanyCash(state, 12_000_000_000)

  state = domain.upgradeStage(state, {
    at: tools.at(0),
    operationId: tools.nextId(),
    placement: { position: findPlacement(domain, state), mode: 'greenfield' },
  })
  state = domain.upgradeStage(state, {
    at: tools.at(0),
    operationId: tools.nextId(),
    networkStorePlacement: { position: findPlacement(domain, state), mode: 'greenfield' },
  })

  for (let index = 0; index < 2; index += 1) {
    state = domain.openNetworkStoreAt(state, {
      position: findPlacement(domain, state),
      mode: 'greenfield',
      at: tools.at(0),
      operationId: tools.nextId(),
    })
  }

  for (const unlockId of NETWORK_UNLOCKS) {
    state = domain.buyAutomationUnlock(state, unlockId, {
      at: tools.at(0),
      operationId: tools.nextId(),
    })
  }

  const [firstRule] = state.automationRules
  state = domain.setAutomationRule(state, {
    ...firstRule,
    enabled: true,
    minStock: 25,
    orderQty: 60,
  })
  state = domain.setAutomationRule(state, {
    id: 'rule-demo-bread',
    productId: 'prod-bread',
    minStock: 50,
    orderQty: 100,
    enabled: true,
    scope: 'single',
    orderMode: 'fixed',
  })

  for (const store of state.stores) {
    for (const [productId, quantity] of STORE_ORDER_PLAN) {
      state = placeOrder(domain, state, tools, store.id, productId, quantity)
    }
  }

  state = simulateOneDayAtATime(domain, state, tools, 10)

  state = domain.applyWithdraw(state, {
    storeId: state.stores[0].id,
    amountCents: 5_000_000,
    at: tools.at(state.day),
    operationId: tools.nextId(),
  })

  state = placeOrder(domain, state, tools, state.stores[0].id, 'prod-cheese', 40, state.day + 1)

  return state
}

async function seedState(page, url, storageKey, schemaVersion, state) {
  const payload = JSON.stringify({
    version: schemaVersion,
    savedAt: new Date().toISOString(),
    state,
  })
  await page.goto(url)
  await page.evaluate(
    ({ key, value }) => {
      localStorage.setItem(key, value)
    },
    { key: storageKey, value: payload },
  )
  await page.reload()
  await page.getByRole('heading', { name: 'Симулятор розничной сети' }).waitFor()
}

async function reloadApp(page) {
  await page.reload()
  await page.getByRole('heading', { name: 'Симулятор розничной сети' }).waitFor()
  await page.waitForTimeout(250)
}

async function openTab(page, name) {
  await page.getByRole('tab', { name, exact: true }).click()
  await page.waitForTimeout(250)
}

async function shot(page, filename) {
  await page.waitForTimeout(350)
  await page.screenshot({ path: path.join(outDir, filename), animations: 'disabled' })
  console.log(`✓ docs/screenshots/${filename}`)
}

async function main() {
  rmSync(outDir, { recursive: true, force: true })
  mkdirSync(outDir, { recursive: true })

  const server = await createServer({
    root: rootDir,
    server: { port: 5199, strictPort: true },
    logLevel: 'error',
  })
  await server.listen()
  const url = server.resolvedUrls?.local?.[0] ?? 'http://localhost:5199/'

  const domain = await server.ssrLoadModule('/src/domain/index.ts')
  const { STORAGE_KEY, STORAGE_SCHEMA_VERSION } = await server.ssrLoadModule(
    '/src/storage/constants.ts',
  )

  const browser = await chromium.launch({
    executablePath: findChromium(),
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  })

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1100 },
      locale: 'ru-RU',
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()

    // --- Ларёк: старт и первые дни -----------------------------------------
    await seedState(page, url, STORAGE_KEY, STORAGE_SCHEMA_VERSION, buildStallState(domain))
    await shot(page, '01-overview-stall.png')

    await openTab(page, 'Операции')
    await shot(page, '02-operations-stall.png')

    await page.getByRole('table', { name: 'Операции' }).scrollIntoViewIfNeeded()
    await shot(page, '03-operations-history.png')

    // --- Сеть: все основные экраны -----------------------------------------
    await seedState(page, url, STORAGE_KEY, STORAGE_SCHEMA_VERSION, buildNetworkState(domain))
    await shot(page, '04-overview-network.png')

    await openTab(page, 'Точки')
    await shot(page, '05-stores-network.png')

    await openTab(page, 'Операции')
    await shot(page, '06-operations-network.png')

    await openTab(page, 'Автоматика')
    await shot(page, '07-automation-tree-network.png')

    await page.getByRole('tab', { name: 'Правила автоматики' }).click()
    await page.waitForTimeout(250)
    await shot(page, '08-automation-rules-network.png')

    await openTab(page, 'Развитие')
    await shot(page, '09-stages-network.png')

    await openTab(page, 'Аналитика')
    await shot(page, '10-analytics-network.png')

    await openTab(page, 'Отчёты')
    await shot(page, '11-totals-network.png')

    await page.getByRole('button', { name: /^Адаптация/ }).click()
    await page.getByRole('button', { name: 'Сбросить адаптацию' }).waitFor()
    await shot(page, '12-adaptation-drawer.png')
    await reloadApp(page)

    await page.getByRole('button', { name: 'Настройки' }).click()
    await page.getByRole('dialog', { name: 'Настройки' }).waitFor()
    await shot(page, '13-settings.png')
    await reloadApp(page)

    await page.getByRole('button', { name: 'Справка' }).click()
    await page.getByRole('dialog', { name: 'Справка' }).waitFor()
    await shot(page, '14-help.png')

    await context.close()

    // --- Узкий экран --------------------------------------------------------
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'ru-RU',
      reducedMotion: 'reduce',
    })
    const mobilePage = await mobile.newPage()
    await seedState(mobilePage, url, STORAGE_KEY, STORAGE_SCHEMA_VERSION, buildNetworkState(domain))
    for (let zoom = 0; zoom < 2; zoom += 1) {
      await mobilePage.getByRole('button', { name: 'Приблизить карту' }).click()
      await mobilePage.waitForTimeout(150)
    }
    await shot(mobilePage, '15-mobile-overview.png')
    await openTab(mobilePage, 'Операции')
    await shot(mobilePage, '16-mobile-operations.png')
    await mobile.close()
  } finally {
    await browser.close()
    await server.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
