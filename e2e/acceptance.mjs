#!/usr/bin/env node
/**
 * E2E-сценарий приёмки симулятора розничной сети.
 *
 * Поднимает настоящий Vite dev server и проходит пользовательский сценарий
 * в Chromium через Playwright:
 *
 *   1. старт: день 1, этап «Ларёк»;
 *   2. «Операции»: заказ 10 шт. молока → строка в «Ожидают поставки», касса меньше;
 *   3. два «Следующий день»: день 2, затем день 3 — поставка прибывает при
 *      симуляции дня прибытия, поэтому после первого клика она ещё ожидает;
 *   4. на дне 3: ожидающая поставка исчезла, молоко есть в остатках (> 0),
 *      в истории видна поставка «0 → 10» и продажи суммарно на 10 шт.;
 *   5. «Ещё» → «Симулировать дни» (4 дня) → день 7;
 *   6. «Аналитика»: сводка выручки и график по дням;
 *   7. «Отчёты»: сверка счёта компании без расхождений;
 *   8. «Адаптация»: сброс множителей спроса к 1.00.
 *
 * Запуск: node e2e/acceptance.mjs
 *
 * Переменные окружения:
 *   E2E_PORT       порт dev-сервера (по умолчанию 4180)
 *   CHROMIUM_PATH  явный путь к бинарнику Chromium
 *   E2E_HEADED=1   показать окно браузера
 *
 * Нужен только установленный `playwright` (без @playwright/test).
 */
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.env.E2E_PORT ?? 4180)
const appTitle = 'Симулятор розничной сети'

/** Ищет Chromium в кеше `~/.cache/ms-playwright` (как scripts/screenshots.mjs). */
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

async function launchBrowser() {
  const options = {
    headless: process.env.E2E_HEADED !== '1',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  }
  const executablePath = findChromium()
  if (!executablePath) {
    console.log('… Chromium в кеше ms-playwright не найден, беру браузер Playwright по умолчанию')
    return chromium.launch(options)
  }
  try {
    return await chromium.launch({ ...options, executablePath })
  } catch (error) {
    console.warn(`… Не удалось запустить ${executablePath}: ${error.message}`)
    console.warn('… Пробую браузер Playwright по умолчанию')
    return chromium.launch(options)
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Повторяет `read`, пока `predicate` не станет истинным: UI обновляется
 * асинхронно, а expect() из @playwright/test здесь недоступен.
 */
async function poll(read, predicate, { message, timeout = 10_000, interval = 100 }) {
  const startedAt = Date.now()
  let last
  while (Date.now() - startedAt < timeout) {
    try {
      last = await read()
      if (predicate(last)) return last
    } catch (error) {
      last = error instanceof Error ? error.message : String(error)
    }
    await sleep(interval)
  }
  throw new Error(`${message} (последнее значение: ${JSON.stringify(last)})`)
}

async function textOf(locator) {
  return ((await locator.first().innerText()) ?? '').trim()
}

function expectText(locator, expected, message, timeout) {
  return poll(
    async () => textOf(locator),
    (value) => value === expected,
    {
      message: `${message}: ожидали «${expected}»`,
      timeout,
    },
  )
}

function expectInputValue(locator, predicate, message, timeout) {
  return poll(() => locator.first().inputValue(), predicate, { message, timeout })
}

/** «100 000,00 ₽» → 100000 (в рублях). */
function parseMoney(text) {
  const normalized = text.replace(/\s/g, '').replace('₽', '').replace(',', '.')
  const value = Number(normalized)
  if (!Number.isFinite(value)) throw new Error(`Не удалось разобрать сумму «${text}»`)
  return value
}

async function moneyOf(page) {
  return parseMoney(await textOf(page.getByLabel('Деньги компании')))
}

function tableRow(table, text) {
  return table.getByRole('row').filter({ hasText: text })
}

function expectRowCount(table, text, expected, message, timeout) {
  return poll(
    () => table.getByRole('row').filter({ hasText: text }).count(),
    (count) => count === expected,
    {
      message,
      timeout,
    },
  )
}

let stepNumber = 0

/** Печатает шаг, выполняет его и добавляет имя шага к ошибке. */
async function step(title, body) {
  stepNumber += 1
  const label = `[${stepNumber}] ${title}`
  console.log(`\n▶ ${label}`)
  const startedAt = Date.now()
  try {
    await body()
  } catch (error) {
    error.message = `${label} — ${error.message}`
    throw error
  }
  console.log(`✓ ${label} (${Date.now() - startedAt} мс)`)
}

async function main() {
  const server = await createServer({
    root: rootDir,
    // Поллинг вместо inotify: в контейнере watcher упирается в лимит открытых файлов.
    server: { port, strictPort: false, watch: { usePolling: true, interval: 1000 } },
    logLevel: 'error',
  })
  await server.listen()
  const url = server.resolvedUrls?.local?.[0] ?? `http://localhost:${port}/`
  console.log(`Dev server: ${url}`)

  const browser = await launchBrowser()
  try {
    // Чистый контекст: localStorage пуст, приложение стартует с начального состояния.
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      locale: 'ru-RU',
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)

    await step('Приложение открывается: день 1, этап «Ларёк»', async () => {
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: appTitle }).waitFor()
      await expectText(page.getByLabel('День симуляции'), '1', 'День симуляции')
      const metrics = page.getByLabel('Ключевые показатели')
      await metrics.getByText('Ларёк', { exact: true }).waitFor()
    })

    const cashBeforeOrder = await moneyOf(page)

    await step('Операции: заказ 10 шт. молока', async () => {
      await page.getByRole('tab', { name: 'Операции', exact: true }).click()

      // «Молоко» — первый товар каталога и выбран в форме по умолчанию;
      // сам товар заказа проверяем по строке «Ожидают поставки» ниже.
      const quantity = page.getByLabel('Количество', { exact: true })
      await quantity.fill('10')
      await quantity.blur()

      await page.getByRole('button', { name: 'Заказать товар', exact: true }).click()
    })

    await step('Заказ виден в «Ожидают поставки», деньги компании уменьшились', async () => {
      const pendingTable = page.getByRole('table', { name: 'Ожидающие заказы' })
      await tableRow(pendingTable, 'Молоко').waitFor()
      assert.equal(
        await pendingTable.getByLabel('Количество поставки', { exact: true }).inputValue(),
        '10',
        'В ожидающей поставке должно быть 10 шт. молока',
      )
      await poll(
        () => moneyOf(page),
        (cash) => cash < cashBeforeOrder,
        {
          message: `Касса компании должна уменьшиться (было ${cashBeforeOrder} ₽)`,
        },
      )
    })

    await step('«Следующий день»: день 2', async () => {
      await page.getByRole('button', { name: 'Следующий день', exact: true }).click()
      await expectText(page.getByLabel('День симуляции'), '2', 'День симуляции')
    })

    await step('«Следующий день»: день 3, поставка принята', async () => {
      await page.getByRole('button', { name: 'Следующий день', exact: true }).click()
      await expectText(page.getByLabel('День симуляции'), '3', 'День симуляции')

      const pendingTable = page.getByRole('table', { name: 'Ожидающие заказы' })
      await expectRowCount(pendingTable, 'Молоко', 0, 'Ожидающая поставка должна исчезнуть')

      const stockTable = page.getByRole('table', { name: 'Остатки', exact: true })
      const milkRow = tableRow(stockTable, 'Молоко')
      await milkRow.waitFor()
      const milkQuantity = Number(await textOf(milkRow.getByRole('cell').nth(1)))
      assert.ok(
        Number.isInteger(milkQuantity) && milkQuantity > 0,
        `После поставки молоко должно быть в остатках (> 0), получили ${milkQuantity}`,
      )
    })

    await step('«Ещё» → «Симулировать дни»: 4 дня, итог — день 7', async () => {
      // 4, а не 5: до дня 7 мы уже потратили два перехода из-за дня прибытия поставки.
      await page.getByRole('button', { name: 'Ещё', exact: true }).click()
      const daysInput = page.getByLabel('Число дней симуляции', { exact: true })
      await daysInput.waitFor()
      await daysInput.fill('4')
      await page.getByRole('button', { name: 'Симулировать дни', exact: true }).click()
      await expectText(page.getByLabel('День симуляции'), '7', 'День симуляции')
    })

    await step('История операций: поставка 0 → 10 и продажи суммарно 10 шт.', async () => {
      await page.getByRole('tab', { name: 'Операции', exact: true }).click()
      const operationsTable = page.getByRole('table', { name: 'Операции', exact: true })
      const filter = page.getByLabel('Фильтр операций', { exact: true })

      // Фильтр снимает проблему пагинации: нужные операции всегда на экране.
      await filter.fill('Поставка')
      const supplyRow = tableRow(operationsTable, 'Поставка').filter({ hasText: 'Молоко' })
      await supplyRow.waitFor()
      assert.match(await textOf(supplyRow), /0 → 10/, 'Поставка должна принять 10 шт. на склад')

      await filter.fill('Продажа')
      const saleRows = tableRow(operationsTable, 'Продажа').filter({ hasText: 'Молоко' })
      await saleRows.first().waitFor()
      let soldTotal = 0
      for (const row of await saleRows.all()) {
        soldTotal += Number(await textOf(row.getByRole('cell').nth(4)))
      }
      assert.equal(soldTotal, 10, 'Продажи должны распродать все принятые 10 шт.')

      await filter.fill('')
    })

    await step('Аналитика: сводка выручки и график по дням', async () => {
      await page.getByRole('tab', { name: 'Аналитика', exact: true }).click()

      const summary = page.getByText(/Средняя выручка:/)
      await summary.first().waitFor()
      const summaryText = await textOf(summary)
      assert.ok(
        !summaryText.includes('нет данных'),
        'После продаж в сводке не должно быть «нет данных»',
      )
      assert.match(
        summaryText,
        /₽\s*\/\s*день/,
        'Сводка должна показывать среднюю выручку в рублях',
      )

      await page.getByText('Выручка по дням', { exact: true }).first().waitFor()
      assert.equal(
        await page.getByText('Пока нет дневной истории', { exact: false }).count(),
        0,
        'При наличии истории карточка выручки не должна показывать пустое состояние',
      )
    })

    await step('Отчёты: сверка счёта компании без расхождений', async () => {
      await page.getByRole('tab', { name: 'Отчёты', exact: true }).click()

      await page.getByText('Сверка счёта компании', { exact: true }).waitFor()
      await poll(
        () => page.getByText('Сверка: ок', { exact: true }).count(),
        (count) => count >= 1,
        {
          message: 'Ожидали успешную сверку кассы',
        },
      )
      assert.equal(
        await page.getByText('Сверка: расхождение', { exact: true }).count(),
        0,
        'Расхождений в сверке быть не должно',
      )
    })

    await step('Адаптация: сброс множителей спроса к 1.00', async () => {
      await page.getByRole('button', { name: /^Адаптация/ }).click()
      await page.getByText('Адаптация спроса', { exact: true }).waitFor()

      const milkMultiplier = page.getByLabel('Множитель спроса Молоко', { exact: true })
      await milkMultiplier.waitFor()
      const before = Number(await milkMultiplier.inputValue())
      assert.notEqual(
        before,
        1,
        'После продаж множитель молока должен отличаться от 1, иначе сброс ничего не проверяет',
      )

      await page.getByRole('button', { name: 'Сбросить адаптацию', exact: true }).click()
      await page.getByRole('tooltip').getByRole('button', { name: 'Сбросить', exact: true }).click()
      await expectInputValue(
        milkMultiplier,
        (value) => Number(value) === 1,
        'После сброса множитель молока должен стать 1.00',
      )
    })

    console.log('\nВсе шаги приёмки пройдены.')
  } finally {
    await browser.close()
    await server.close()
  }
}

main().catch((error) => {
  console.error(`\n✗ E2E упал: ${error.message}`)
  process.exitCode = 1
})
